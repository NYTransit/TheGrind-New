import { useStripe, Elements, PaymentElement, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from "../lib/queryClient";
import { useToast } from "../hooks/use-toast";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { CheckCircle } from "lucide-react";
import { Link, useLocation } from 'wouter';

// Make sure to call `loadStripe` outside of a component's render to avoid
// recreating the `Stripe` object on every render.
const stripePublicKey = (import.meta as any).env?.VITE_STRIPE_PUBLIC_KEY as string;
if (!stripePublicKey) {
  throw new Error('Missing required Stripe key: VITE_STRIPE_PUBLIC_KEY');
}
const stripePromise = loadStripe(stripePublicKey);

const SubscribeForm = ({ plan, discountPrice }: { plan: string; discountPrice?: number }) => {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!stripe || !elements) {
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.hostname.includes('localhost') ? window.location.origin : 'https://app.grindtestprep.com'}/home`,
        },
      });

      if (error) {
        toast({
          title: "Payment Failed",
          description: error.message,
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PaymentElement />
      <Button 
        type="submit" 
        disabled={!stripe || isSubmitting}
        className="w-full bg-[#1E40AF] hover:bg-[#1E40AF]/90"
        data-testid="button-complete-subscription"
      >
        {isSubmitting ? 'Processing...' : `Subscribe to ${plan === 'annual' ? 'Annual' : 'Monthly'} Plan`}
      </Button>
    </form>
  );
};

export default function Subscribe() {
  const [location, navigate] = useLocation();
  const [clientSecret, setClientSecret] = useState("");
  const [subscriptionDetails, setSubscriptionDetails] = useState<any>(null);
  
  // Get plan and discount from URL params
  const params = new URLSearchParams(location.split('?')[1] || '');
  const plan = params.get('plan') || 'monthly';
  const discountPrice = params.get('discount') ? parseFloat(params.get('discount')!) : undefined;
  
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

    // Create subscription as soon as the page loads
    apiRequest("POST", "/api/create-subscription", { plan, discountPrice })
      .then((res) => res.json())
      .then((data) => {
        if (data.status === 'active') {
          toast({
            title: "Already Subscribed",
            description: "You already have an active subscription!",
          });
          navigate('/home');
          return;
        }
        setClientSecret(data.clientSecret);
        setSubscriptionDetails(data);
      })
      .catch((error) => {
        console.error('Subscription creation error:', error);
        toast({
          title: "Error",
          description: "Failed to create subscription. Please try again.",
          variant: "destructive",
        });
      });
  }, [user, plan, discountPrice, navigate, toast]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 dark:text-gray-400 mb-4">Please sign in to subscribe</p>
          <Link to="/auth/signin">
            <Button>Sign In</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!clientSecret) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" aria-label="Loading"/>
      </div>
    );
  }

  const planDetails = {
    monthly: {
      name: 'Monthly Plan',
      price: '$24.99/month',
      description: 'Full access with monthly billing',
      originalPrice: undefined as string | undefined
    },
    annual: {
      name: 'Annual Plan', 
      price: discountPrice ? `$${discountPrice}/year` : '$99/year',
      originalPrice: discountPrice ? '$99/year' : undefined,
      description: discountPrice ? 'Special discount pricing!' : 'Save with annual billing'
    }
  };

  const currentPlan = planDetails[plan as keyof typeof planDetails];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 pb-24">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
            Complete Your Subscription
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400">
            Join thousands of students improving their SAT scores
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Plan Details */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{currentPlan.name}</CardTitle>
                {plan === 'annual' && discountPrice && (
                  <Badge variant="secondary" className="bg-green-100 text-green-800">
                    50% OFF
                  </Badge>
                )}
              </div>
              <CardDescription>{currentPlan.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <div className="text-3xl font-bold text-[#1E40AF]">
                  {currentPlan.price}
                </div>
                {currentPlan.originalPrice && (
                  <div className="text-lg text-gray-500 line-through">
                    {currentPlan.originalPrice}
                  </div>
                )}
              </div>
              
              <div className="space-y-3">
                {[
                  'Unlimited baseline tests',
                  'Daily personalized practice',
                  'Advanced progress tracking',
                  'Score prediction algorithms',
                  'Detailed explanations',
                  'Streak rewards & gamification'
                ].map((feature, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-green-500" />
                    <span className="text-gray-700 dark:text-gray-300">{feature}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Payment Form */}
          <Card>
            <CardHeader>
              <CardTitle>Payment Details</CardTitle>
              <CardDescription>
                Secure payment powered by Stripe
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Elements stripe={stripePromise} options={{ clientSecret }}>
                <SubscribeForm plan={plan} discountPrice={discountPrice} />
              </Elements>
            </CardContent>
          </Card>
        </div>

        <div className="text-center mt-8">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            By subscribing, you agree to our Terms of Service and Privacy Policy.
            You can cancel anytime from your account settings.
          </p>
        </div>
      </div>
    </div>
  );
}