import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, Calendar, CreditCard, ArrowUpCircle, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface UserSubscription {
  id: string;
  subscriptionStatus: 'active' | 'canceled' | 'past_due' | 'pending';
  subscriptionPlan: 'monthly' | 'annual';
  subscriptionEndsAt: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
}

export default function Billing() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch user subscription data
  const { data: user, isLoading } = useQuery({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  const { data: subscriptionDetails, isLoading: isLoadingSubscription } = useQuery({
    queryKey: ["/api/subscription/details"],
    enabled: !!user?.id,
    retry: false,
  });

  // Cancel subscription mutation
  const cancelSubscription = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/subscription/cancel");
    },
    onSuccess: () => {
      toast({
        title: "Subscription Canceled",
        description: "Your subscription has been canceled. You'll retain access until your current period ends.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/subscription/details"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel subscription",
        variant: "destructive",
      });
    },
  });

  // Upgrade to annual mutation
  const upgradeToAnnual = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/subscription/upgrade-annual");
    },
    onSuccess: (data) => {
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to start upgrade process",
        variant: "destructive",
      });
    },
  });

  if (isLoading || isLoadingSubscription) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="space-y-6">
          <div className="h-8 bg-gray-200 rounded animate-pulse"></div>
          <div className="h-32 bg-gray-200 rounded animate-pulse"></div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You need to be logged in to view billing information.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const subscription = subscriptionDetails || user;
  const isMonthly = subscription?.subscriptionPlan === 'monthly';
  const isAnnual = subscription?.subscriptionPlan === 'annual';
  const isActive = subscription?.subscriptionStatus === 'active';
  const expirationDate = subscription?.subscriptionEndsAt ? new Date(subscription.subscriptionEndsAt) : null;

  const handleCancelSubscription = () => {
    if (confirm('Are you sure you want to cancel your subscription? You will retain access until your current billing period ends.')) {
      cancelSubscription.mutate();
    }
  };

  const handleUpgradeToAnnual = () => {
    upgradeToAnnual.mutate();
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Billing & Subscription</h1>
          <p className="text-muted-foreground">Manage your subscription and billing settings</p>
        </div>

        {/* Subscription Status Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Subscription Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isActive ? (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  No active subscription found. You're currently on the free tier.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        Active Subscription
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        {isMonthly ? 'Monthly' : 'Annual'} Plan
                      </span>
                    </div>
                    
                    {expirationDate && (
                      <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        {isMonthly ? (
                          <>Renews on {format(expirationDate, 'MMM d, yyyy')}</>
                        ) : (
                          <>Expires on {format(expirationDate, 'MMM d, yyyy')}</>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Management Actions */}
                <div className="space-y-3 pt-4 border-t">
                  {isMonthly && (
                    <>
                      <div>
                        <Button 
                          onClick={handleUpgradeToAnnual}
                          disabled={upgradeToAnnual.isPending}
                          className="w-full sm:w-auto"
                        >
                          <ArrowUpCircle className="h-4 w-4 mr-2" />
                          {upgradeToAnnual.isPending ? 'Processing...' : 'Upgrade to Annual Plan'}
                        </Button>
                        <p className="text-sm text-muted-foreground mt-1">
                          Save money with our annual plan
                        </p>
                      </div>
                      
                      <div>
                        <Button 
                          variant="destructive" 
                          onClick={handleCancelSubscription}
                          disabled={cancelSubscription.isPending}
                          className="w-full sm:w-auto"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          {cancelSubscription.isPending ? 'Canceling...' : 'Cancel Subscription'}
                        </Button>
                        <p className="text-sm text-muted-foreground mt-1">
                          You'll retain access until your current period ends
                        </p>
                      </div>
                    </>
                  )}

                  {isAnnual && (
                    <Alert>
                      <Calendar className="h-4 w-4" />
                      <AlertDescription>
                        Your annual subscription will expire on {expirationDate ? format(expirationDate, 'MMM d, yyyy') : 'N/A'}. 
                        Annual subscriptions cannot be managed or canceled early.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Billing History */}
        <Card>
          <CardHeader>
            <CardTitle>Billing History</CardTitle>
            <CardDescription>
              View your past payments and invoices
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-muted-foreground">
              <CreditCard className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Billing history will be available here</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}