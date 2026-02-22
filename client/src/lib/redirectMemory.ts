/**
 * Smart Redirect Memory System
 * Stores where users were trying to go before login and redirects them back after authentication
 */

const REDIRECT_MEMORY_KEY = 'grind_intended_destination';

interface RedirectData {
  path: string;
  timestamp: number;
  params?: URLSearchParams;
}

export const redirectMemory = {
  /**
   * Store the current location as the intended destination
   */
  store(path?: string): void {
    const currentPath = path || window.location.pathname + window.location.search;
    
    // Don't store auth-related paths as destinations
    if (currentPath.startsWith('/auth/') || currentPath === '/' || currentPath === '') {
      return;
    }
    
    const redirectData: RedirectData = {
      path: currentPath,
      timestamp: Date.now(),
      params: new URLSearchParams(window.location.search)
    };
    
    try {
      sessionStorage.setItem(REDIRECT_MEMORY_KEY, JSON.stringify(redirectData));
      console.log('📍 Stored redirect destination:', currentPath);
    } catch (error) {
      console.warn('Failed to store redirect destination:', error);
    }
  },

  /**
   * Get the stored intended destination
   */
  get(): string | null {
    try {
      const stored = sessionStorage.getItem(REDIRECT_MEMORY_KEY);
      if (!stored) return null;
      
      const redirectData: RedirectData = JSON.parse(stored);
      
      // Expire redirect memory after 1 hour
      if (Date.now() - redirectData.timestamp > 60 * 60 * 1000) {
        this.clear();
        return null;
      }
      
      console.log('🎯 Retrieved redirect destination:', redirectData.path);
      return redirectData.path;
    } catch (error) {
      console.warn('Failed to retrieve redirect destination:', error);
      return null;
    }
  },

  /**
   * Clear the stored destination
   */
  clear(): void {
    try {
      sessionStorage.removeItem(REDIRECT_MEMORY_KEY);
      console.log('🗑️ Cleared redirect memory');
    } catch (error) {
      console.warn('Failed to clear redirect destination:', error);
    }
  },

  /**
   * Store current location and redirect to signin
   */
  storeAndRedirectToSignin(setLocation: (path: string) => void, currentPath?: string): void {
    this.store(currentPath);
    setLocation('/auth/signin');
  }
};