import { useEffect, useState } from "react";
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

/**
 * Hook to capture and store referral codes from URL parameters
 * Validates referral codes via API and stores them for attribution
 */
export function useReferralTracking() {
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Check URL parameters for referral code (both 'ref' and 'r' params for compatibility)
    const urlParams = new URLSearchParams(window.location.search);
    const refParam = urlParams.get('ref') || urlParams.get('r');
    
    if (refParam) {
      // Validate and store referral code via API
      apiRequest('GET', `/api/referral/resolve?r=${refParam}`)
        .then(() => {
          sessionStorage.setItem('referralCode', refParam);
          setReferralCode(refParam);
          toast({
            title: "Referral Applied!",
            description: "You'll earn $10 when you subscribe, and your friend will too!",
          });
        })
        .catch((error) => {
          console.error('Failed to apply referral code:', error);
          // Still store locally as fallback for manual entry later
          sessionStorage.setItem('referralCode', refParam);
          setReferralCode(refParam);
        });
      
      // Clean up URL by removing referral parameters
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('ref');
      newUrl.searchParams.delete('r');
      window.history.replaceState({}, document.title, newUrl.toString());
      
      // Analytics tracking
      if (typeof window !== 'undefined' && (window as any).gtag) {
        (window as any).gtag('event', 'referral_click', {
          referral_code: refParam,
          source: 'url_parameter'
        });
      }
    } else {
      // Check if we have a stored referral code
      const storedRef = sessionStorage.getItem('referralCode');
      if (storedRef) {
        setReferralCode(storedRef);
      }
    }
  }, [toast]);

  const clearReferralCode = () => {
    sessionStorage.removeItem('referralCode');
    setReferralCode(null);
  };

  return {
    referralCode,
    clearReferralCode,
    hasReferralCode: !!referralCode
  };
}