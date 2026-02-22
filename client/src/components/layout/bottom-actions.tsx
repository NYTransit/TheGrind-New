import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import ShareBar from "@/components/share/ShareBar";

export default function BottomActions() {
  const { user } = useAuth();
  
  // Fetch user's entitlement to check subscription status
  const { data: entitlement } = useQuery({
    queryKey: ["/api/entitlement"],
    enabled: !!user,
  });
  
  // Fetch full user data to get subscription plan details
  const { data: userData } = useQuery({
    queryKey: ["/api/auth/user"],
    enabled: !!user,
  });
  
  // Fetch user's referral code and stats
  const { data: referralData } = useQuery({
    queryKey: ["/api/referral/my-code"],
    enabled: !!user,
  });

  // If no user, don't show the share bar
  if (!user) {
    return null;
  }

  // Check if user has annual subscription specifically
  // Only annual subscribers or free_forever users can access referrals
  const hasAnnualSubscription = (entitlement?.state === 'paid_active' || entitlement?.state === 'paid_grace') 
                                && userData?.subscriptionPlan === 'annual';
  const isFreeForever = entitlement?.state === 'free_forever';
  
  const canAccessReferrals = hasAnnualSubscription || isFreeForever;

  // Show ShareBar even if referral data is still loading
  const referralUrl = referralData?.referralLink || "";

  return (
    <ShareBar 
      referralUrl={referralUrl}
      userName={user?.firstName || user?.username}
      hasActiveSubscription={canAccessReferrals}
    />
  );
}