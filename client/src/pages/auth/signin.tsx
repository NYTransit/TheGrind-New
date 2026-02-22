import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useWarningDialog } from "@/hooks/use-warning-dialog";
import { apiRequest } from "@/lib/queryClient";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";

const emailSchema = z.object({
  email: z.string().email("Valid email address is required").trim(),
});

type EmailData = z.infer<typeof emailSchema>;

export default function SignIn() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { showWarning } = useWarningDialog();
  const { user } = useAuth();
  const [step, setStep] = useState<"email" | "sent">("email");
  const [email, setEmail] = useState("");
  const [failureCount, setFailureCount] = useState(0);
  const [resendCount, setResendCount] = useState(0);
  const [lastResendTime, setLastResendTime] = useState<number | null>(null);
  const [resendCooldownTime, setResendCooldownTime] = useState(0);

  // Redirect to home if already authenticated
  if (user) {
    setLocation("/home");
    return null;
  }

  const emailForm = useForm<EmailData>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      email: "",
    },
  });

  const requestMagicLinkMutation = useMutation({
    mutationFn: async (emailData: EmailData) => {
      const response = await apiRequest("POST", "/api/auth/signin", emailData);
      return response.json();
    },
    onSuccess: (data) => {
      setEmail(data.email);
      setStep("sent");
      
      // Enhanced UX: Track resend attempts
      if (resendCount > 0) {
        setResendCount(prev => prev + 1);
        setLastResendTime(Date.now());
        
        toast({
          title: "Magic link resent!",
          description: `We've sent another link to ${data.email}. Check your inbox and spam folder.`,
        });
      } else {
        toast({
          title: "Magic link sent!",
          description: `Check your email at ${data.email} and click the link to sign in.`,
        });
      }
    },
    onError: (error: any) => {
      const newFailureCount = failureCount + 1;
      setFailureCount(newFailureCount);
      
      // Check if it's a 404 error (account not found)
      const isAccountNotFound = error.message?.includes("404") || error.message?.includes("No account found") || error.message?.includes("not found");
      
      if (isAccountNotFound) {
        if (newFailureCount === 1) {
          // First failure - friendly message asking to double-check
          showWarning(
            "Please double-check your email",
            "Make sure you've entered the correct email address and try again.",
            "warning"
          );
        } else if (newFailureCount >= 2) {
          // Second failure - redirect to signup with explanation
          showWarning(
            "We can't find your account",
            "It looks like you don't have an account yet. Let's get you signed up!",
            "warning"
          );
          
          // Redirect to signup after a brief delay
          setTimeout(() => {
            setLocation("/auth/signup");
          }, 2000);
        }
      } else {
        // Other errors - show generic error message
        showWarning(
          "Sign in failed",
          error.message || "Something went wrong. Please try again.",
          "error"
        );
      }
    },
  });

  const onEmailSubmit = (data: EmailData) => {
    // Reset failure count if user changes email
    if (data.email !== email) {
      setFailureCount(0);
      setResendCount(0);
      setLastResendTime(null);
    }
    requestMagicLinkMutation.mutate(data);
  };

  // Enhanced UX: Handle resend cooldown
  const handleResend = () => {
    const now = Date.now();
    const cooldownDuration = Math.min(30000 + (resendCount * 15000), 120000); // 30s + 15s per attempt, max 2min
    
    if (lastResendTime && now - lastResendTime < cooldownDuration) {
      const remainingTime = Math.ceil((cooldownDuration - (now - lastResendTime)) / 1000);
      toast({
        title: "Please wait",
        description: `You can request another link in ${remainingTime} seconds.`,
        variant: "destructive"
      });
      return;
    }
    
    setResendCount(prev => prev + 1);
    requestMagicLinkMutation.mutate({ email: email.trim() });
  };

  // Enhanced UX: Update cooldown timer
  useEffect(() => {
    if (!lastResendTime) return;
    
    const cooldownDuration = Math.min(30000 + (resendCount * 15000), 120000);
    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, cooldownDuration - (now - lastResendTime));
      setResendCooldownTime(Math.ceil(remaining / 1000));
      
      if (remaining === 0) {
        clearInterval(interval);
      }
    }, 1000);
    
    return () => clearInterval(interval);
  }, [lastResendTime, resendCount]);

  if (step === "sent") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-purple-800 flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-lg mx-auto mb-6">
              <img 
                src="/square-logo.png" 
                alt="The Grind Logo" 
                className="w-full h-full object-cover"
                data-testid="img-signin-sent-logo"
              />
            </div>
            
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Check Your Email</h1>
            <p className="text-gray-600 mb-4">
              We sent a magic link to
            </p>
            <p className="text-purple-600 font-semibold mb-4">{email}</p>
            <p className="text-gray-500 text-sm">
              Click the link in your email to sign in to your account. Make sure to check your spam folder just in case.
            </p>
          </div>

          <div className="space-y-6">
            <div className="text-center bg-purple-50 p-6 rounded-xl">
              <div className="text-6xl mb-4">📧</div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Magic link sent!
              </h3>
              <p className="text-gray-600 text-sm">
                Check your inbox and click the link to sign in. Make sure to check your spam folder just in case.
                The link will expire in 1 hour.
              </p>
            </div>

            <div className="text-center">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setStep("email");
                  setFailureCount(0); // Reset failure count when changing email
                }}
                className="text-gray-600 hover:text-gray-800"
                data-testid="button-signin-back-to-email"
              >
                ← Use different email
              </Button>
            </div>
            
            <div className="text-center">
              <Button
                type="button"
                onClick={handleResend}
                disabled={requestMagicLinkMutation.isPending || resendCooldownTime > 0}
                variant="outline"
                className="text-purple-600 border-purple-200 hover:bg-purple-50 disabled:opacity-50"
                data-testid="button-signin-resend-magic-link"
              >
                {requestMagicLinkMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : resendCooldownTime > 0 ? (
                  `Resend in ${resendCooldownTime}s`
                ) : resendCount > 0 ? (
                  `Resend Magic Link (${resendCount})`
                ) : (
                  "Resend Magic Link"
                )}
              </Button>
              {resendCount > 0 && (
                <p className="text-xs text-gray-500 mt-2">
                  Still not receiving emails? Check your spam folder or contact support.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Email step
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-purple-800 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-lg mx-auto mb-6">
            <img 
              src="/square-logo.png" 
              alt="The Grind Logo" 
              className="w-full h-full object-cover"
              data-testid="img-signin-logo"
            />
          </div>
          
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome Back</h1>
          <p className="text-gray-600 mb-4">
            Sign in to continue your SAT prep journey
          </p>
        </div>

        <Form {...emailForm}>
          <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-6">
            <FormField
              control={emailForm.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-gray-900 font-medium">Email Address</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      placeholder="Enter your email"
                      className="border-gray-200 focus:border-purple-500 focus:ring-purple-500"
                      data-testid="input-signin-email"
                      disabled={requestMagicLinkMutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              disabled={requestMagicLinkMutation.isPending}
              className="w-full bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700 text-white font-semibold py-4 rounded-xl text-lg shadow-lg"
              data-testid="button-signin-send-magic-link"
            >
              {requestMagicLinkMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Sending magic link...
                </>
              ) : (
                "Send Magic Link"
              )}
            </Button>
          </form>
        </Form>

        <div className="mt-8 text-center">
          <Button
            variant="ghost"
            onClick={() => setLocation("/auth/signup")}
            className="text-gray-600 hover:text-gray-800"
            data-testid="button-signin-go-to-signup"
          >
            ← Back to Sign Up
          </Button>
        </div>
      </div>
    </div>
  );
}