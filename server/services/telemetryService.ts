import type { Request } from 'express';

interface TelemetryEvent {
  event: string;
  userId?: string;
  sessionId?: string;
  data?: Record<string, any>;
  timestamp: string;
  ip?: string;
  userAgent?: string;
  path?: string;
  method?: string;
}

interface UserProperties {
  userId: string;
  email?: string;
  firstName?: string;
  subscriptionTier?: string;
  registrationDate?: string;
  baselineCompleted?: boolean;
  [key: string]: any;
}

class TelemetryService {
  private events: TelemetryEvent[] = [];
  private userProperties: Map<string, UserProperties> = new Map();
  
  /**
   * Track a user action or event
   */
  trackEvent(
    event: string, 
    data?: Record<string, any>, 
    req?: Request
  ): void {
    const telemetryEvent: TelemetryEvent = {
      event,
      userId: (req as any)?.user?.id,
      sessionId: (req as any)?.sessionID,
      data: this.sanitizeData(data || {}),
      timestamp: new Date().toISOString(),
      ip: req?.ip,
      userAgent: req?.get('User-Agent'),
      path: req?.path,
      method: req?.method,
    };

    this.events.push(telemetryEvent);
    
    // Enhanced logging with structured data
    console.log(`📊 [TELEMETRY] ${event}`, {
      event: telemetryEvent.event,
      userId: telemetryEvent.userId,
      data: telemetryEvent.data,
      timestamp: telemetryEvent.timestamp,
      ip: telemetryEvent.ip?.substring(0, 8) + '***', // Mask IP for privacy
      path: telemetryEvent.path
    });
    
    // Keep only last 1000 events in memory to prevent memory leak
    if (this.events.length > 1000) {
      this.events = this.events.slice(-1000);
    }
  }

  /**
   * Update user properties for better segmentation
   */
  identifyUser(userId: string, properties: Partial<UserProperties>): void {
    const existing = this.userProperties.get(userId) || { userId };
    this.userProperties.set(userId, { ...existing, ...properties });
    
    console.log(`📊 [TELEMETRY] User identified: ${userId}`, {
      userId,
      properties: this.sanitizeData(properties)
    });
  }

  /**
   * Track page views and navigation
   */
  trackPageView(page: string, req?: Request): void {
    this.trackEvent('page_view', {
      page,
      referrer: req?.get('Referer'),
      timestamp: new Date().toISOString()
    }, req);
  }

  /**
   * Track authentication events with security context
   */
  trackAuthEvent(
    event: 'login_start' | 'login_success' | 'login_failed' | 'logout' | 'signup_start' | 'signup_success' | 'magic_link_sent' | 'magic_link_clicked',
    data?: Record<string, any>,
    req?: Request
  ): void {
    // Enhanced security tracking
    const securityData = {
      ...data,
      ip_country: data?.ipCountry,
      login_method: data?.method || 'magic_link',
      user_agent_hash: req?.get('User-Agent')?.substring(0, 20) + '***',
      timestamp: new Date().toISOString()
    };

    this.trackEvent(`auth_${event}`, securityData, req);
  }

  /**
   * Track learning progress and engagement
   */
  trackLearningEvent(
    event: 'baseline_start' | 'baseline_complete' | 'daily_drop_start' | 'daily_drop_complete' | 'question_answered' | 'session_timeout',
    data?: Record<string, any>,
    req?: Request
  ): void {
    const learningData = {
      ...data,
      session_duration: data?.sessionDuration,
      questions_completed: data?.questionsCompleted,
      accuracy: data?.accuracy,
      section: data?.section,
      timestamp: new Date().toISOString()
    };

    this.trackEvent(`learning_${event}`, learningData, req);
  }

  /**
   * Track business metrics
   */
  trackBusinessEvent(
    event: 'subscription_started' | 'subscription_cancelled' | 'payment_success' | 'payment_failed' | 'trial_started' | 'trial_ended',
    data?: Record<string, any>,
    req?: Request
  ): void {
    const businessData = {
      ...data,
      plan_type: data?.planType,
      amount: data?.amount,
      currency: data?.currency,
      timestamp: new Date().toISOString()
    };

    this.trackEvent(`business_${event}`, businessData, req);
  }

  /**
   * Get analytics summary for admin dashboard
   */
  getAnalyticsSummary(timeframe: '24h' | '7d' | '30d' = '24h'): Record<string, any> {
    const now = Date.now();
    const timeframes = {
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000
    };
    
    const cutoff = now - timeframes[timeframe];
    const recentEvents = this.events.filter(e => 
      new Date(e.timestamp).getTime() > cutoff
    );

    const eventCounts = recentEvents.reduce((acc, event) => {
      acc[event.event] = (acc[event.event] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const uniqueUsers = new Set(
      recentEvents.filter(e => e.userId).map(e => e.userId)
    ).size;

    return {
      timeframe,
      totalEvents: recentEvents.length,
      uniqueUsers,
      topEvents: Object.entries(eventCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10),
      totalUsers: this.userProperties.size
    };
  }

  /**
   * Sanitize data to remove sensitive information
   */
  private sanitizeData(data: Record<string, any>): Record<string, any> {
    const sanitized = { ...data };
    
    // Remove sensitive fields
    const sensitiveFields = ['password', 'token', 'apiKey', 'creditCard', 'ssn', 'fullEmail'];
    sensitiveFields.forEach(field => {
      if (sanitized[field]) {
        delete sanitized[field];
      }
    });
    
    // Mask email addresses - keep domain for analytics
    if (sanitized.email) {
      const [local, domain] = sanitized.email.split('@');
      sanitized.email = `${local.substring(0, 2)}***@${domain}`;
    }
    
    // Truncate long strings to prevent log bloat
    Object.keys(sanitized).forEach(key => {
      if (typeof sanitized[key] === 'string' && sanitized[key].length > 200) {
        sanitized[key] = sanitized[key].substring(0, 200) + '...';
      }
    });
    
    return sanitized;
  }

  /**
   * Export events for external analytics services (future enhancement)
   */
  exportEvents(format: 'json' | 'csv' = 'json'): string {
    if (format === 'json') {
      return JSON.stringify(this.events, null, 2);
    }
    
    // CSV format for spreadsheet analysis
    const headers = ['timestamp', 'event', 'userId', 'path', 'ip'];
    const rows = this.events.map(e => [
      e.timestamp,
      e.event,
      e.userId || '',
      e.path || '',
      e.ip?.substring(0, 8) + '***' || ''
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }
}

export const telemetryService = new TelemetryService();