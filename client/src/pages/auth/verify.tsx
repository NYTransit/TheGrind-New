import { useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { authManager } from "@/lib/authManager";
import { redirectMemory } from "@/lib/redirectMemory";
import { Loader2, CheckCircle, XCircle } from "lucide-react";
// Logo removed during cleanup - using placeholder
const logoImage = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%236366f1'/%3E%3Ctext x='32' y='40' text-anchor='middle' fill='white' font-size='24' font-weight='bold'%3ETG%3C/text%3E%3C/svg%3E";

export default function VerifyMagicLink() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Get token from URL params
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  const verifyMutation = useMutation({
    mutationFn: async (token: string) => {
      // Simplified: Use the apiRequest helper which handles cross-domain calls
      const response = await apiRequest('GET', `/api/auth/verify?token=${token}`);
      return await response.json(); // CRITICAL FIX #1: Parse the JSON response
    },
    onSuccess: async (response) => {
      // Extract data from the server's successResponse wrapper
      const data = response.data || response;
      
      // Store the JWT access token from the response
      if (data.access_token && data.expires_in) {
        authManager.setAccessToken(data.access_token, data.expires_in);
      }
      
      // Refresh user data
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      toast({
        title: "Welcome to The Grind!",
        description: "Your account has been verified successfully!",
      });
      
      // Smart redirect: Check for stored intended destination
      const intendedDestination = redirectMemory.get();
      
      if (intendedDestination) {
        // User was trying to go somewhere specific before login
        redirectMemory.clear();
        setLocation(intendedDestination);
      } else {
        // Default behavior: Auto-login based on baseline completion (FIX #6)
        if (data.user?.baselineCompleted) {
          setLocation("/");
        } else {
          setLocation("/baseline");
        }
      }
    },
    onError: (error: any) => {
      toast({
        title: "Verification failed",
        description: error.message || "The verification link is invalid or has expired",
        variant: "destructive",
      });
      
      // Redirect to signup after a delay
      setTimeout(() => {
        setLocation("/auth/signup");
      }, 3000);
    },
  });

  useEffect(() => {
    if (token) {
      verifyMutation.mutate(token);
    } else {
      toast({
        title: "Invalid verification link",
        description: "No verification token found",
        variant: "destructive",
      });
      setTimeout(() => {
        setLocation("/auth/signup");
      }, 3000);
    }
  }, [token]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-purple-800 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-lg mx-auto mb-6">
            <img 
              src="/square-logo.png" 
              alt="The Grind Logo" 
              className="w-full h-full object-cover"
              data-testid="img-verify-logo"
            />
          </div>
          
          {verifyMutation.isPending && (
            <>
              <Loader2 className="w-16 h-16 text-purple-600 mx-auto mb-4 animate-spin" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Verifying your account...</h1>
              <p className="text-gray-600">Please wait while we verify your magic link.</p>
            </>
          )}
          
          {verifyMutation.isSuccess && (
            <>
              <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Account verified!</h1>
              <p className="text-gray-600">Welcome to The Grind! Redirecting you to your home page...</p>
            </>
          )}
          
          {verifyMutation.isError && (
            <>
              <XCircle className="w-16 h-16 text-red-600 mx-auto mb-4" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Verification failed</h1>
              <p className="text-gray-600">The verification link is invalid or has expired. Redirecting you to sign up...</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}