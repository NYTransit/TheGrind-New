import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, Crown, Mail, ArrowRight, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { authManager } from "@/lib/authManager";

// Twitter conversion tracking types
declare global {
  interface Window {
    twq: (action: string, eventId: string, options?: { conversion_id?: string | null }) => void;
  }
}

interface PaymentVerificationResponse {
  success: boolean;
  user: {
    id: string;
    email: string;
    firstName: string;
  };
  entitlement: {
    state: string;
    periodEnd?: string;
    source: string;
  };
  sessionToken?: string;
}

export default function Success() {
  const [, setLocation] = useLocation();
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Extract session_id from URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const sessionIdParam = urlParams.get("session_id");
    setSessionId(sessionIdParam);
  }, []);

  // Verify payment and activate account
  const { data: verification, isLoading, error } = useQuery<PaymentVerificationResponse>({
    queryKey: ["/api/stripe/verify-payment", sessionId],
    queryFn: async () => {
      // Extract email from URL if available for fallback verification
      const urlParams = new URLSearchParams(window.location.search);
      const email = urlParams.get('email');
      
      const response = await apiRequest("POST", "/api/stripe/verify-payment", { 
        sessionId,
        email 
      });
      return await response.json();
    },
    enabled: !!sessionId,
    retry: 3,
    retryDelay: 1000,
  });

  // Send magic link mutation
  const sendMagicLinkMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/auth/send-backup-link", {
        email: verification?.user?.email
      });
      return await response.json();
    },
    onSuccess: () => {
      alert("Magic link sent to your email!");
    },
  });

  // Auto-login with session token if provided
  useEffect(() => {
    if (verification?.sessionToken && verification.success) {
      // Twitter conversion tracking for successful payment
      if (typeof window !== 'undefined' && window.twq) {
        window.twq('event', 'tw-qcmi5-qcmi7', {
          conversion_id: sessionId // Use session ID as unique identifier
        });
      }
      
      // Update authManager to use the new token
      authManager.setAccessToken(verification.sessionToken, 30 * 24 * 60 * 60); // 30 days
      
      // Set a small delay to ensure the token is stored before navigation
      setTimeout(() => {
        setLocation("/home");
      }, 1000);
    }
  }, [verification, setLocation]);

  const goToDashboard = () => {
    if (verification?.sessionToken) {
      // Update authManager to use the new token
      authManager.setAccessToken(verification.sessionToken, 30 * 24 * 60 * 60); // 30 days
    }
    setLocation("/home");
  };

  if (!sessionId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <h2 className="text-xl font-semibold text-red-600 mb-2">Invalid Access</h2>
            <p className="text-gray-600 mb-4">This page requires a valid payment session.</p>
            <Button onClick={() => setLocation("/")} variant="outline">
              Return Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
            <h2 className="text-xl font-semibold mb-2">Verifying Your Payment</h2>
            <p className="text-gray-600">Please wait while we confirm your subscription...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !verification?.success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <h2 className="text-xl font-semibold text-red-600 mb-2">Payment Verification Failed</h2>
            <p className="text-gray-600 mb-4">
              We couldn't verify your payment automatically. If your payment was processed, your account should be activated within 5 minutes.
            </p>
            <Alert className="mb-4 text-left">
              <AlertDescription>
                <strong>Payment processed?</strong> Check your email for a receipt. If you were charged, please wait a few minutes and try logging in.
              </AlertDescription>
            </Alert>
            <div className="space-y-2">
              <Button onClick={() => setLocation("/auth/login")} className="w-full">
                Try Logging In
              </Button>
              <Button onClick={() => setLocation("/")} variant="outline" className="w-full">
                Return Home
              </Button>
              <Button 
                onClick={() => sendMagicLinkMutation.mutate()} 
                variant="outline" 
                className="w-full"
                disabled={sendMagicLinkMutation.isPending}
              >
                {sendMagicLinkMutation.isPending ? "Sending..." : "Send Login Link"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { user, entitlement } = verification;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
            <CheckCircle className="h-10 w-10 text-green-600" />
          </div>
          <CardTitle className="text-2xl text-green-600">Payment Successful!</CardTitle>
          <CardDescription className="text-lg">
            Your card has been charged. You now have access to The Grind.
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Account Summary */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-3">
              <Crown className="h-5 w-5 text-yellow-500" />
              <h3 className="font-semibold">Account Activated</h3>
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Email:</span>
                <p className="font-medium">{user.email}</p>
              </div>
              <div>
                <span className="text-gray-600">Status:</span>
                <p className="font-medium capitalize text-green-600">
                  {entitlement.state.replace('_', ' ')}
                </p>
              </div>
              {entitlement.periodEnd && (
                <div className="col-span-2">
                  <span className="text-gray-600">Access until:</span>
                  <p className="font-medium">
                    {new Date(entitlement.periodEnd).toLocaleDateString()}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <Button 
              onClick={goToDashboard}
              className="w-full h-12 text-lg bg-blue-600 hover:bg-blue-700"
              data-testid="button-go-home"
            >
              <ArrowRight className="h-5 w-5 mr-2" />
              Go to My Dashboard
            </Button>

            <Button 
              onClick={() => sendMagicLinkMutation.mutate()}
              variant="outline"
              className="w-full h-12"
              disabled={sendMagicLinkMutation.isPending}
              data-testid="button-send-magic-link"
            >
              <Mail className="h-5 w-5 mr-2" />
              {sendMagicLinkMutation.isPending ? "Sending..." : "Send My Magic Link"}
            </Button>
          </div>

          {/* Additional Information */}
          <Alert>
            <Mail className="h-4 w-4" />
            <AlertDescription>
              <strong>Backup Login:</strong> We recommend sending yourself a Magic Link as a backup way to access your account from any device.
            </AlertDescription>
          </Alert>

          <div className="text-center text-sm text-gray-600">
            <p>Questions? <a href="/contact" className="text-blue-600 hover:underline">Contact our support team</a></p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}