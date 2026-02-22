import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Edit, CreditCard, ExternalLink, Calendar, Mail, School } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import SatTestDatePrompt from "@/components/SatTestDatePrompt";

export default function Settings() {
  const [, setLocation] = useLocation();
  
  const { data: user, isLoading } = useQuery({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  const { data: subscriptionDetails, isLoading: isLoadingSubscription } = useQuery({
    queryKey: ["/api/subscription/details"],
    enabled: !!user?.id,
    retry: false,
  });

  // Handle Stripe Customer Portal
  const handleManageSubscription = async () => {
    try {
      const response = await apiRequest("POST", "/api/stripe/create-portal-session");
      if (response.url) {
        window.location.href = response.url;
      }
    } catch (error) {
      console.error("Failed to open billing portal:", error);
      // Fallback to billing page
      setLocation("/billing");
    }
  };

  if (isLoading || isLoadingSubscription) {
    return (
      <div className="container mx-auto p-4 max-w-6xl">
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="h-8 bg-gray-200 rounded animate-pulse w-32"></div>
            <div className="h-5 bg-gray-200 rounded animate-pulse w-64"></div>
          </div>
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="h-48 bg-gray-200 rounded-lg animate-pulse"></div>
            <div className="h-48 bg-gray-200 rounded-lg animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto p-4 max-w-6xl">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Settings</h1>
          <p className="text-muted-foreground">Please log in to view your settings.</p>
        </div>
      </div>
    );
  }

  const subscription = subscriptionDetails || user;
  const hasActiveSubscription = subscription?.subscriptionStatus === 'active';
  const isMonthlyPlan = subscription?.subscriptionPlan === 'monthly';
  const isAnnualPlan = subscription?.subscriptionPlan === 'annual';
  const subscriptionEndsAt = subscription?.subscriptionEndsAt ? new Date(subscription.subscriptionEndsAt) : null;
  
  // Determine subscription status for display
  const getSubscriptionStatus = () => {
    if (!hasActiveSubscription && !subscription?.subscriptionStatus) {
      return { badge: "No plan", color: "bg-gray-100 text-gray-800" };
    }
    if (subscription?.subscriptionStatus === 'canceled') {
      return { badge: "Canceled", color: "bg-gray-100 text-gray-800" };
    }
    if (subscription?.subscriptionStatus === 'past_due') {
      return { badge: "Past due", color: "bg-orange-100 text-orange-800" };
    }
    if (hasActiveSubscription) {
      return { badge: "Active", color: "bg-green-100 text-green-800" };
    }
    return { badge: "No plan", color: "bg-gray-100 text-gray-800" };
  };

  const status = getSubscriptionStatus();

  // Generate initials for avatar
  const getInitials = () => {
    if (user.firstName && user.lastName) {
      return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`;
    }
    if (user.firstName) {
      return user.firstName.charAt(0);
    }
    if (user.username) {
      return user.username.charAt(0);
    }
    return "U";
  };

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      {/* Page Header */}
      <div className="space-y-2 mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage your account and preferences</p>
      </div>

      {/* Two-column grid: Profile and Subscription */}
      <div className="grid lg:grid-cols-2 gap-6">
        
        {/* Profile Card */}
        <Card className="h-fit">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-lg font-semibold">Profile</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLocation("/edit-profile")}
              className="h-8 px-3"
            >
              <Edit className="h-3 w-3 mr-1" />
              Edit Profile
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start space-x-3">
              <Avatar className="h-12 w-12">
                <AvatarImage src={user.profileImageUrl} alt="Profile avatar" />
                <AvatarFallback className="bg-primary text-white font-medium">
                  {getInitials()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-medium text-gray-900 dark:text-white text-sm leading-tight">
                  {user.username || 'username'}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-tight">
                  {user.firstName || 'Name'} • {user.schoolName || 'School'}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-500 leading-tight">
                  {user.email}
                </p>
                {user.createdAt && (
                  <p className="text-xs text-gray-500 dark:text-gray-500 leading-tight">
                    Joined {format(new Date(user.createdAt), 'MMM yyyy')}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* SAT Test Date Card */}
        <Card className="h-fit">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-lg font-semibold">SAT Test Date</CardTitle>
            <Calendar className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent className="space-y-4">
            {user?.plannedSatDate ? (
              <div className="space-y-2">
                <p className="font-medium text-sm text-gray-900 dark:text-white">
                  {format(new Date(user.plannedSatDate), 'MMMM d, yyyy')}
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Your SAT test date
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setLocation("/edit-profile")}
                  className="h-8 w-full"
                >
                  <Edit className="h-3 w-3 mr-1" />
                  Change Date
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="font-medium text-sm text-gray-900 dark:text-white">
                  No test date set
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Set your SAT test date to track your progress and get targeted practice
                </p>
                <SatTestDatePrompt 
                  contextLocation="settings_page" 
                  onSaved={() => {
                    window.location.reload();
                  }}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Subscription Card */}
        <Card className="h-fit">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-lg font-semibold">Subscription</CardTitle>
            {hasActiveSubscription && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleManageSubscription}
                className="h-8 px-3"
              >
                <CreditCard className="h-3 w-3 mr-1" />
                Manage
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            
            {/* Status Row */}
            <div className="flex items-center justify-between">
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                {status.badge}
              </span>
              {hasActiveSubscription && (
                <button
                  onClick={() => setLocation("/billing")}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Billing history
                </button>
              )}
            </div>

            {/* Plan Summary */}
            {hasActiveSubscription ? (
              <div className="space-y-2">
                <p className="font-medium text-sm text-gray-900 dark:text-white">
                  {isMonthlyPlan ? 'Monthly • $24.99' : 'Annual • $99.00'}
                </p>
                
                {isMonthlyPlan && (
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    Renews automatically until canceled.
                  </p>
                )}
                
                {subscriptionEndsAt && (
                  <div className="space-y-1">
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      {isMonthlyPlan ? 'Renews on' : 'Expires on'} {format(subscriptionEndsAt, 'MMM d, yyyy')}
                    </p>
                    {isMonthlyPlan && (
                      <p className="text-xs text-gray-500 dark:text-gray-500">
                        You can change or cancel any time in Manage.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : subscription?.subscriptionStatus === 'canceled' ? (
              <div className="space-y-2">
                <p className="font-medium text-sm text-gray-900 dark:text-white">
                  {isMonthlyPlan ? 'Monthly • $24.99' : 'Annual • $99.00'}
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Access ends on {subscriptionEndsAt ? format(subscriptionEndsAt, 'MMM d, yyyy') : 'N/A'}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleManageSubscription}
                  className="h-8 w-full"
                >
                  Resume subscription
                </Button>
              </div>
            ) : subscription?.subscriptionStatus === 'past_due' ? (
              <div className="space-y-2">
                <p className="font-medium text-sm text-gray-900 dark:text-white">
                  {isMonthlyPlan ? 'Monthly • $24.99' : 'Annual • $99.00'}
                </p>
                <p className="text-xs text-orange-600 dark:text-orange-400">
                  Payment failed. Update your card to keep access.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleManageSubscription}
                  className="h-8 w-full border-orange-300 text-orange-600 hover:bg-orange-50"
                >
                  Fix payment
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="font-medium text-sm text-gray-900 dark:text-white">
                  No active plan
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Get unlimited access to practice questions and baselines
                </p>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setLocation("/subscribe")}
                  className="h-8 w-full"
                >
                  Choose a plan
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}