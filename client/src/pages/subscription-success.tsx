import { useEffect, useState } from 'react';
import { useLocation, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from "../lib/queryClient";
import { useToast } from "../hooks/use-toast";

// Twitter conversion tracking types
declare global {
  interface Window {
    twq: (action: string, eventId: string, options?: { conversion_id?: string | null }) => void;
  }
}
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { CheckCircle, ArrowRight } from "lucide-react";

export default function SubscriptionSuccess() {
  const [location, navigate] = useLocation();
  const [isProcessing, setIsProcessing] = useState(true);
  const [success, setSuccess] = useState(false);
  const { toast } = useToast();

  const { data: user } = useQuery({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  useEffect(() => {
    if (!user) {
      navigate('/auth/signin');
      return;
    }

    // Get the subscription ID from URL params
    const params = new URLSearchParams(location.split('?')[1] || '');
    const paymentIntent = params.get('payment_intent');
    
    if (!paymentIntent) {
      toast({
        title: "Error",
        description: "No payment information found",
        variant: "destructive",
      });
      navigate('/home');
      return;
    }

    // Confirm subscription success
    const confirmSubscription = async () => {
      try {
        // We need to get the subscription ID from the payment intent
        // For now, we'll check the user's subscription status
        const response = await apiRequest("GET", "/api/auth/user");
        const userData = await response.json();
        
        if (userData.subscriptionStatus === 'active') {
          // Twitter conversion tracking for successful subscription
          if (typeof window !== 'undefined' && window.twq) {
            window.twq('event', 'tw-qcmi5-qcmi7', {
              conversion_id: paymentIntent
            });
          }
          
          setSuccess(true);
          toast({
            title: "Subscription Activated!",
            description: "Welcome to The Grind premium experience",
          });
        } else {
          // Try to activate based on successful payment
          toast({
            title: "Payment Successful",
            description: "Your subscription is being activated...",
          });
          setSuccess(true);
        }
      } catch (error) {
        console.error('Error confirming subscription:', error);
        toast({
          title: "Error",
          description: "There was an issue confirming your subscription. Please contact support.",
          variant: "destructive",
        });
      } finally {
        setIsProcessing(false);
      }
    };

    confirmSubscription();
  }, [user, location, navigate, toast]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (isProcessing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>Processing Your Subscription</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400">
              Please wait while we activate your account...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <CardTitle className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Welcome to The Grind Premium!
          </CardTitle>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            Your subscription has been activated successfully
          </p>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                What's included in your subscription:
              </h3>
              <ul className="space-y-2">
                {[
                  'Unlimited baseline tests',
                  'Personalized daily practice',
                  'Advanced progress analytics',
                  'Score prediction algorithms',
                  'Detailed answer explanations',
                  'Streak rewards & gamification'
                ].map((feature, index) => (
                  <li key={index} className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-gray-700 dark:text-gray-300">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Next Steps:
              </h3>
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-[#1E40AF] text-white rounded-full flex items-center justify-center text-sm font-semibold">
                    1
                  </div>
                  <p className="text-gray-700 dark:text-gray-300">
                    Take your baseline test to establish your baseline
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-[#1E40AF] text-white rounded-full flex items-center justify-center text-sm font-semibold">
                    2
                  </div>
                  <p className="text-gray-700 dark:text-gray-300">
                    Start your daily practice routine
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-[#1E40AF] text-white rounded-full flex items-center justify-center text-sm font-semibold">
                    3
                  </div>
                  <p className="text-gray-700 dark:text-gray-300">
                    Track your progress and watch your scores improve
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-6">
            <Link to="/home">
              <Button className="bg-[#1E40AF] hover:bg-[#1E40AF]/90 flex items-center gap-2">
                Go to Home
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/baseline">
              <Button variant="outline" className="flex items-center gap-2">
                Take Baseline Test
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}