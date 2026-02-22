// Modern JWT Authentication Manager - No cookies required
class AuthManager {
  private accessToken: string | null = null;
  private refreshTimeout: NodeJS.Timeout | null = null;

  constructor() {
    // Check for existing session on app start
    this.checkExistingSession();
  }

  private checkExistingSession() {
    // Check for access token in URL parameters (from subdomain redirect)
    const urlParams = new URLSearchParams(window.location.search);
    const urlToken = urlParams.get('access_token');
    if (urlToken) {
      // Store the token and clean up the URL
      this.setAccessToken(urlToken, 3600); // Default 1 hour expiry
      // Clean up URL to remove token from address bar
      const cleanUrl = window.location.href.split('?')[0];
      window.history.replaceState({}, document.title, cleanUrl);
      return;
    }
    
    // First check if we have a stored access token that's still valid
    const storedExpiry = sessionStorage.getItem('tokenExpiry');
    const storedToken = sessionStorage.getItem('accessToken');
    
    if (storedToken && storedExpiry && Date.now() < parseInt(storedExpiry)) {
      // Restore the token to memory
      this.accessToken = storedToken;
      this.scheduleTokenRefresh(parseInt(storedExpiry));
      return;
    }
    
    
    // No valid stored token, try to refresh using HTTP-only refresh cookie
    this.refreshAccessToken().catch(() => {
      // No valid session found, clear any stale data
      this.clearAuth();
    });
  }

  async login(credentials: { email: string; password?: string } | { magicToken: string }) {
    const endpoint = 'magicToken' in credentials ? '/api/auth/verify-magic' : '/api/auth/login';
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
      credentials: 'include' // Sends/receives HttpOnly cookie
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || 'Authentication failed');
    }

    const { access_token, expires_in } = await response.json();
    this.setAccessToken(access_token, expires_in);
    
    return { success: true };
  }

  async logout() {
    try {
      // Save any pending progress before logout
      await this.saveAllPendingProgress();
      
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      // Log logout errors for monitoring (production-safe)
      if (process.env.NODE_ENV === 'development') {
        console.error('Logout request failed:', error);
      }
    } finally {
      this.clearAuth();
      // Force redirect to public landing page
      window.location.href = "/";
      window.location.reload();
    }
  }

  // Save all pending progress before logout
  private async saveAllPendingProgress() {
    const progressPromises: Promise<any>[] = [];

    // Save baseline session progress if any exists
    const baselineSessionId = sessionStorage.getItem('baselineSessionId');
    const currentBaselineSection = sessionStorage.getItem('currentBaselineSection');
    if (baselineSessionId && currentBaselineSection) {
      const saveProgressPromise = fetch('/api/baseline/save-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ 
          sessionId: baselineSessionId,
          section: currentBaselineSection,
          saveReason: 'logout'
        })
      }).catch(error => {
        console.error('Failed to save baseline session:', error);
      });
      progressPromises.push(saveProgressPromise);
    }

    // Save practice session progress if any exists
    const practiceSessionData = sessionStorage.getItem('practiceSessionData');
    if (practiceSessionData) {
      try {
        const sessionData = JSON.parse(practiceSessionData);
        const savePracticePromise = fetch('/api/practice/save-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ 
            ...sessionData,
            saveReason: 'logout'
          })
        }).catch(error => {
          console.error('Failed to save practice session:', error);
        });
        progressPromises.push(savePracticePromise);
      } catch (parseError) {
        console.error('Failed to parse practice session data:', parseError);
      }
    }

    // Wait for all save operations to complete (with timeout)
    if (progressPromises.length > 0) {
      try {
        await Promise.race([
          Promise.all(progressPromises),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Save timeout')), 3000)
          )
        ]);

      } catch (error) {
        console.warn('Some progress save operations failed or timed out:', error);
      }
    }
  }

  public setAccessToken(token: string, expiresIn: number) {
    this.accessToken = token;
    const expiryTime = Date.now() + (expiresIn * 1000);
    
    // Store both token and expiry in sessionStorage for persistence
    sessionStorage.setItem('accessToken', token);
    sessionStorage.setItem('tokenExpiry', expiryTime.toString());
    
    this.scheduleTokenRefresh(expiryTime);
  }

  private scheduleTokenRefresh(expiryTime: number) {
    // Clear any existing timeout
    if (this.refreshTimeout) clearTimeout(this.refreshTimeout);
    
    // Schedule refresh 1 minute before expiry (minimum 30 seconds from now)
    const timeUntilRefresh = Math.max(30000, expiryTime - Date.now() - 60000);
    
    this.refreshTimeout = setTimeout(() => {
      this.refreshAccessToken();
    }, timeUntilRefresh);
  }

  private async refreshAccessToken(): Promise<boolean> {
    try {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include'
      });

      if (response.ok) {
        const { access_token, expires_in } = await response.json();
        this.setAccessToken(access_token, expires_in);
        return true;
      }
      
      this.clearAuth();
      return false;
    } catch (error) {
      this.clearAuth();
      return false;
    }
  }

  private clearAuth() {
    this.accessToken = null;
    sessionStorage.removeItem('accessToken');
    sessionStorage.removeItem('tokenExpiry');
    localStorage.clear(); // Clear all local storage as well
    if (this.refreshTimeout) {
      clearTimeout(this.refreshTimeout);
      this.refreshTimeout = null;
    }
  }

  getAuthHeaders(): Record<string, string> {
    // Try to restore token from storage if not in memory
    if (!this.accessToken) {
      const storedToken = sessionStorage.getItem('accessToken');
      const storedExpiry = sessionStorage.getItem('tokenExpiry');
      
      if (storedToken && storedExpiry && Date.now() < parseInt(storedExpiry)) {
        this.accessToken = storedToken;
      } else {
        return {};
      }
    }

    // Check if token is expired
    const expiry = sessionStorage.getItem('tokenExpiry');
    if (expiry && Date.now() > parseInt(expiry)) {
      this.refreshAccessToken();
      return {};
    }

    return {
      'Authorization': `Bearer ${this.accessToken}`
    };
  }

  isAuthenticated(): boolean {
    // Try to restore token from storage if not in memory
    if (!this.accessToken) {
      const storedToken = sessionStorage.getItem('accessToken');
      const storedExpiry = sessionStorage.getItem('tokenExpiry');
      
      if (storedToken && storedExpiry && Date.now() < parseInt(storedExpiry)) {
        this.accessToken = storedToken;
        return true;
      }
      return false;
    }

    const expiry = sessionStorage.getItem('tokenExpiry');
    return expiry ? Date.now() < parseInt(expiry) : false;
  }

  // Get user info from token without making API call
  getUserInfo(): { userId: string; email?: string } | null {
    if (!this.accessToken) return null;

    try {
      const payload = JSON.parse(atob(this.accessToken.split('.')[1]));
      return { userId: payload.userId, email: payload.email };
    } catch {
      return null;
    }
  }
}

export const authManager = new AuthManager();