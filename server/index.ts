import express, { type Request, Response, NextFunction } from "express";
import path from "path";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { registerHealthChecks } from "./middleware/healthChecks";
import helmet from "helmet";
import cors from "cors";
import cron from "node-cron";

// Environment variable validation for production readiness
const requiredEnvVars = ['DATABASE_URL', 'OPENAI_API_KEY', 'STRIPE_SECRET_KEY', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

// CRITICAL SECURITY FIX #3: Require SESSION_SECRET in production
if (process.env.NODE_ENV === 'production') {
  requiredEnvVars.push('SESSION_SECRET');
}

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`❌ Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}
console.log(`✅ All required environment variables are set`);

const app = express();

// CRITICAL SECURITY FIX #1: Trust proxy for proper cookie handling behind CDN/proxy
app.set('trust proxy', 1);

// CRITICAL SECURITY FIX #2: Disable x-powered-by header
app.disable("x-powered-by");

// CRITICAL SECURITY FIX #5: Add helmet for HTTP security headers
app.use(helmet({ 
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: [
        "'self'", 
        "https://js.stripe.com", 
        "https://static.ads-twitter.com",
        "https://static.cloudflareinsights.com",
        "blob:", 
        "data:"
      ],
      connectSrc: ["'self'", "https:", "wss:"],
      imgSrc: ["'self'", "data:", "https:"],
      frameSrc: ["'self'", "https://js.stripe.com"],
    },
  } : {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: [
        "'self'", 
        "'unsafe-eval'", 
        "'unsafe-inline'", 
        "blob:", 
        "data:",
        "https://replit.com",
        "https://static.ads-twitter.com",
        "https://static.cloudflareinsights.com"
      ],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: ["'self'", "https:", "ws:", "wss:", "http:"],
    },
  }
}));

// CRITICAL SECURITY FIX #6: CORS configuration for production domains
const allowedOrigins = process.env.NODE_ENV === 'production' 
  ? [
      'https://grindtestprep.com',
      'https://www.grindtestprep.com',
      'https://app.grindtestprep.com',
    ]
  : [
      'http://localhost:5000', 
      'http://127.0.0.1:5000',
      'http://localhost:5173', 
      'http://127.0.0.1:5173'
    ];

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    try {
      const host = new URL(origin).host;
      const ok = allowedOrigins.includes(origin) || /(^|.)grindtestprep.com$/i.test(host);
      return cb(ok ? null : new Error(`Origin ${origin} not allowed by CORS`), ok);
    } catch {
      return cb(new Error('Invalid Origin header'), false);
    }
  },
  credentials: true,
  methods: ['GET','POST','PUT','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','X-Requested-With'],
  optionsSuccessStatus: 200
}));

// Register health checks first
registerHealthChecks(app);

// CRITICAL SECURITY FIX #1: Register Stripe webhook BEFORE any body parsers
import { registerStripeWebhook } from "./webhooks/stripeWebhook";
registerStripeWebhook(app);

// Now safe to add JSON body parser (after webhook registration)
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Fix MIME type for JavaScript modules
app.use((req, res, next) => {
  if (req.path.endsWith('.js') || req.path.endsWith('.ts') || req.path.endsWith('.tsx')) {
    res.setHeader('Content-Type', 'application/javascript');
  }
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  // Set up daily grind email cron job - runs at 8:00 AM Eastern Time every day
  cron.schedule('0 8 * * *', async () => {
    try {
      console.log('🕗 Triggering daily grind email at 8:00 AM ET...');
      const { dailyEmailScheduler } = await import('./services/dailyEmailScheduler');
      await dailyEmailScheduler.scheduleDailyGrindEmails();
    } catch (error) {
      console.error('Error in daily grind email cron job:', error);
    }
  }, {
    timezone: "America/New_York"
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    
    // Sanitize error messages for production to prevent information leakage
    let message = "Internal Server Error";
    if (process.env.NODE_ENV === "development") {
      message = err.message || "Internal Server Error";
    } else {
      // Only expose safe error messages in production
      if (status === 400) message = "Bad Request";
      else if (status === 401) message = "Unauthorized";
      else if (status === 403) message = "Forbidden";
      else if (status === 404) message = "Not Found";
      else if (status === 429) message = "Too Many Requests";
    }

    res.status(status).json({ message });
    
    // Log the full error for debugging (but don't expose to client)
    console.error(`Error ${status}: ${err.message}`, err.stack);
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  // Health check endpoints
  app.get('/healthz', (_req, res) => res.status(200).send('ok'));
  
  // Serve debug file for testing
  app.get("/auth-debug.html", (req, res) => {
    res.sendFile(path.resolve(import.meta.dirname, "..", "auth-debug.html"));
  });

  console.log(`NODE_ENV: ${process.env.NODE_ENV}, app.get("env"): ${app.get("env")}`);
  
  // Import error handling middleware BEFORE Vite setup
  const { errorHandler, notFoundHandler } = await import("./middleware/errorHandler");

  // Force production mode for better Replit compatibility
  if (process.env.FORCE_PRODUCTION === "true" || process.env.NODE_ENV === "production") {
    console.log("Serving static files in production mode...");
    serveStatic(app);
  } else {
    console.log("Setting up Vite development server...");
    await setupVite(app, server);
  }
  
  // Add general error handling middleware AFTER Vite setup to avoid interfering with frontend routes
  app.use(errorHandler);

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
