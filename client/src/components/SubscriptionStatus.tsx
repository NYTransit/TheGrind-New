import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock } from "lucide-react";

interface EntitlementObject {
  state: "trial_active" | "trial_expired" | "paid_active" | "paid_grace" | "free_forever";
  trialEndsAt?: string;
  periodEnd?: string;
  graceUntil?: string;
  source: "stripe" | "school_domain" | "promo" | "admin";
  lastWebhookAt?: string;
  version: number;
}

interface AccessCheckResponse {
  hasAccess: boolean;
  entitlement: EntitlementObject | null;
  shouldShowUpgrade: boolean;
  shouldShowBillingBanner: boolean;
}

export function SubscriptionStatus() {
  const [, setLocation] = useLocation();

  // Fetch user's entitlement status
  const { data: accessCheck, isLoading, error } = useQuery<AccessCheckResponse>({
    queryKey: ["/api/access-check"],
    refetchInterval: 5 * 60 * 1000, // Check every 5 minutes
  });

  if (isLoading || error || !accessCheck) {
    return null; // Don't show anything while loading or on error
  }

  const { entitlement } = accessCheck;

  // Only show the subscription status card for trial_active users
  // Hide completely for paid subscribers and other states
  if (!entitlement || entitlement.state !== "trial_active") {
    return null;
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return null;
    return new Date(dateString).toLocaleDateString();
  };

  const trialEndDate = entitlement.trialEndsAt ? formatDate(entitlement.trialEndsAt) : null;

  const handleUpgradeClick = () => {
    setLocation("/billing");
  };

  return (
    <Card className="bg-orange-50 border-orange-200">
      <CardHeader className="pb-3">
        <div className="flex items-center space-x-2">
          <Clock className="h-5 w-5 text-orange-600" />
          <CardTitle className="text-lg font-semibold text-orange-900">Free Trial Active</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm text-orange-700">
          {trialEndDate ? (
            <p>Your free trial ends on <strong>{trialEndDate}</strong>. Upgrade at any time to continue your SAT prep journey!</p>
          ) : (
            <p>Your free trial is active. Upgrade at any time to unlock unlimited access!</p>
          )}
        </div>
        
        <Button 
          onClick={handleUpgradeClick}
          className="w-full bg-orange-600 hover:bg-orange-700 text-white"
          data-testid="button-upgrade-plan"
        >
          Upgrade Your Plan
        </Button>
      </CardContent>
    </Card>
  );
}