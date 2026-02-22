import { Switch, Route, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { redirectMemory } from "@/lib/redirectMemory";
import { performSmartRedirect } from "@/lib/subdomainDetection";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WarningDialogProvider } from "@/hooks/use-warning-dialog";
import { WarningDialog } from "@/components/ui/warning-dialog";
import { useAuth } from "@/hooks/useAuth";
import { useReferralTracking } from "@/hooks/useReferralTracking";
import { useBaselineCompletion } from "@/hooks/useBaselineCompletion";
import { Suspense, useState, useEffect } from "react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { cn } from "@/lib/utils";

// Critical pages (loaded immediately)
import Landing from "@/pages/new-landing";
import Splash from "@/pages/auth/splash";
import Home from "./pages/home";

// Lazy-loaded pages for bundle optimization
import { 
  LazyBaseline, 
  LazyPractice, 
  LazyProgress, 
  LazySettings,
  LazySignup,
  LazyVerify,
  LazyDailyDrop,
  LazyPracticeQuestion 
} from "./utils/lazy-imports";

// Auth pages (immediate load for quick access)
import SignIn from "@/pages/auth/signin";
import AgeRestriction from "@/pages/age-restriction";

// Static pages (lazy loaded as they're less frequently accessed)
import { lazy } from "react";
const Friends = lazy(() => import("./pages/friends"));
const ReviewMistakes = lazy(() => import("./pages/review-mistakes"));
const Ranking = lazy(() => import("./pages/ranking"));
const Parent = lazy(() => import("./pages/parent"));
const EditProfile = lazy(() => import("./pages/edit-profile"));
const PrivacyPolicy = lazy(() => import("./pages/privacy-policy"));
const TermsOfService = lazy(() => import("./pages/terms-of-service"));
const HowItWorks = lazy(() => import("./pages/how-it-works"));
const ContactSupport = lazy(() => import("./pages/contact-support"));
const Legal = lazy(() => import("./pages/legal"));
const SchoolPTA = lazy(() => import("./pages/school-pta"));
const QuestionBreakdown = lazy(() => import("./pages/question-breakdown"));
const Subscribe = lazy(() => import("./pages/subscribe"));
const SubscriptionSuccess = lazy(() => import("./pages/subscription-success"));
const SignupSubscription = lazy(() => import("./pages/auth/signup-subscription"));
const Success = lazy(() => import("./pages/success"));
const Cancel = lazy(() => import("./pages/cancel"));
const Billing = lazy(() => import("./pages/Billing"));
const PracticeTest = lazy(() => import("./pages/PracticeTest"));
const ShareMobile = lazy(() => import("./pages/ShareMobile"));

// Layout components
import BottomActions from "@/components/layout/bottom-actions";
import Header from "@/components/layout/header";
import UnifiedNav from "@/components/layout/unified-nav";
import NotFound from "@/pages/not-found";

// Loading fallback for lazy components
const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
  </div>
);

function AuthFlow() {
  const [location] = useLocation();
  
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/splash" component={Splash} />
        <Route path="/auth/signup" component={LazySignup} />
        <Route path="/auth/signin" component={SignIn} />
        <Route path="/auth/verify" component={LazyVerify} />
        <Route path="/age-restriction" component={AgeRestriction} />
        <Route path="/privacy-policy" component={PrivacyPolicy} />
        <Route path="/terms-of-service" component={TermsOfService} />
        <Route path="/legal" component={Legal} />
        <Route path="/school-pta" component={SchoolPTA} />
        <Route path="/subscribe" component={Subscribe} />
        <Route path="/subscription-success" component={SubscriptionSuccess} />
        <Route path="/auth/signup-subscription" component={SignupSubscription} />
        <Route path="/success" component={Success} />
        <Route path="/cancel" component={Cancel} />
        <Route component={Landing} />
      </Switch>
    </Suspense>
  );
}

// Baseline Gate Component - implements first-login flow and routing
function BaselineGate({ children }: { children: React.ReactNode }) {
  const { baselineStatus } = useBaselineCompletion();
  const [location, setLocation] = useLocation();
  const [showBaselineRequiredModal, setShowBaselineRequiredModal] = useState(false);
  const [allowTemporaryAccess, setAllowTemporaryAccess] = useState(false);

  useEffect(() => {
    // Wait for baseline status to be determined (not loading)
    if (baselineStatus === 'loading') return;

    // First-login flow: Force baseline completion for new users
    if (baselineStatus === 'not_started') {
      // Check if user has explicitly chosen to skip baseline for this session
      const hasSkippedThisSession = sessionStorage.getItem('baseline_skipped_this_session');
      
      // Allow access to practice page without baseline completion
      const allowedWithoutBaseline = ['/practice'];
      const isOnAllowedPage = allowedWithoutBaseline.some(path => location.startsWith(path));
      
      if (!hasSkippedThisSession && !allowTemporaryAccess && !isOnAllowedPage) {
        // Force user to baseline screen on first login (except for practice)
        if (!location.startsWith('/baseline')) {
          setLocation('/baseline');
          return;
        }
      }
    } else if (baselineStatus === 'in_progress') {
      // If baseline is in progress and not on baseline page, redirect to resume
      if (!location.startsWith('/baseline')) {
        setLocation('/baseline');
        return;
      }
    } else if (baselineStatus === 'completed') {
      // If user is on any baseline path but has completed baseline, redirect to home
      if (location.startsWith('/baseline')) {
        setLocation('/');
        return;
      }
      // Clear any session flags since baseline is now complete
      sessionStorage.removeItem('baseline_skipped_this_session');
    }
  }, [baselineStatus, location, setLocation, allowTemporaryAccess]);

  // Show loading state while waiting for baseline status
  if (baselineStatus === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return <>{children}</>;
}

function MainApp() {
  const [location] = useLocation();
  const isQuestionPage = location === "/baseline"; // Allow navigation on daily drop page
  const isFullPageExperience = false; // Removed practice-test from full-page experience
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  
  return (
    <BaselineGate>
      <div className="min-h-screen bg-gray-50 dark:bg-dark">
        {/* Desktop navigation */}
        {!isQuestionPage && !isFullPageExperience && !isMobile && <UnifiedNav />}
        
        <main className={cn(
          isQuestionPage || isFullPageExperience ? "" : "pt-4",
          !isQuestionPage && !isFullPageExperience && isMobile ? "pb-20" : ""
        )}>
          <Suspense fallback={<LoadingFallback />}>
            <Switch>
            <Route path="/" component={Home} />
            <Route path="/home" component={Home} />
            <Route path="/baseline" component={LazyBaseline} />
            <Route path="/daily" component={LazyDailyDrop} />
            <Route path="/practice" component={LazyPractice} />
            <Route path="/practice/:sessionId" component={LazyPractice} />
            <Route path="/practice/:sessionId/question/:questionIndex" component={LazyPracticeQuestion} />
            <Route path="/practice-test" component={PracticeTest} />
            <Route path="/progress" component={LazyProgress} />
            <Route path="/review-mistakes" component={ReviewMistakes} />
            <Route path="/friends" component={Friends} />
            <Route path="/rank" component={Ranking} />
            <Route path="/parent" component={Parent} />
            <Route path="/settings" component={LazySettings} />
            <Route path="/edit-profile" component={EditProfile} />
            <Route path="/privacy-policy" component={PrivacyPolicy} />
            <Route path="/terms-of-service" component={TermsOfService} />
            <Route path="/how-it-works" component={HowItWorks} />
            <Route path="/contact-support" component={ContactSupport} />
            <Route path="/legal" component={Legal} />
            <Route path="/school-pta" component={SchoolPTA} />
            <Route path="/question-breakdown" component={QuestionBreakdown} />
            <Route path="/subscribe" component={Subscribe} />
            <Route path="/subscription-success" component={SubscriptionSuccess} />
            <Route path="/billing" component={Billing} />
            <Route path="/share/instagram" component={ShareMobile} />
            <Route path="/share/tiktok" component={ShareMobile} />
            <Route path="/share/snapchat" component={ShareMobile} />
            <Route path="/share/mobile" component={ShareMobile} />
            <Route component={NotFound} />
            </Switch>
          </Suspense>
        </main>
        
        {/* Mobile navigation */}
        {!isQuestionPage && !isFullPageExperience && isMobile && <UnifiedNav mobile />}
        {!isQuestionPage && !isFullPageExperience && !isMobile && <BottomActions />}
      </div>
    </BaselineGate>
  );
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();
  
  // Smart Subdomain Detection - automatically redirect to correct domain
  useEffect(() => {
    if (!isLoading && !location.startsWith('/auth/verify')) {
      // Store intended destination before any redirects
      if (!isAuthenticated && location !== '/' && location !== '/auth/signin') {
        redirectMemory.store(location);
      }
      
      // Perform smart redirect based on auth state and current route
      performSmartRedirect(isAuthenticated, isLoading, location);
    }
  }, [isAuthenticated, isLoading, location]);

  // Always show auth flow for verification routes regardless of auth status
  if (location.startsWith('/auth/verify')) {
    return <AuthFlow />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return isAuthenticated ? <MainApp /> : <AuthFlow />;
}

function App() {
  // Initialize referral tracking at app level
  useReferralTracking();
  
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WarningDialogProvider>
            <Toaster />
            <WarningDialog />
            <Router />
          </WarningDialogProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
