import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useWarningDialog } from "@/hooks/use-warning-dialog";
import { apiRequest } from "@/lib/queryClient";

const signupSchema = z.object({
  firstName: z.string().min(1, "First name is required").trim(),
  email: z.string().email("Valid email address is required").trim(),
  birthYear: z.number().min(1900, "Valid birth year is required").max(new Date().getFullYear()).optional().refine((val) => val !== undefined, "Birth year is required"),
  captchaAnswer: z.number().min(0, "Please solve the math problem"),
  agreeTerms: z.boolean().refine((val) => val === true, {
    message: "You must agree to the terms and conditions",
  }),
}).refine((data) => {
  // Age validation: user must be at least 15
  const currentYear = new Date().getFullYear();
  const age = currentYear - data.birthYear;
  return age >= 15;
}, {
  message: "You must be at least 15 years old to use The Grind",
  path: ["birthYear"],
});

type SignupData = z.infer<typeof signupSchema>;

export default function SignUp() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { showWarning } = useWarningDialog();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [captchaQuestion, setCaptchaQuestion] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [showRetryButton, setShowRetryButton] = useState(false);
  
  // Helper function to check if an error is retryable (network/server issues)
  const isRetryableError = (error: any): boolean => {
    const message = error.message?.toLowerCase() || '';
    const isNetworkError = message.includes('network') || 
                          message.includes('fetch') || 
                          message.includes('timeout') ||
                          message.includes('connection') ||
                          error.message?.includes('500') ||
                          error.message?.includes('502') ||
                          error.message?.includes('503') ||
                          error.message?.includes('504');
    
    // Don't retry validation errors or duplicate email
    const isValidationError = message.includes('already exists') ||
                             message.includes('validation') ||
                             message.includes('invalid') ||
                             message.includes('required');
    
    return isNetworkError && !isValidationError;
  };
  
  const form = useForm<SignupData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      firstName: "",
      email: "",
      birthYear: undefined,
      captchaAnswer: undefined,
      agreeTerms: false,
    },
  });

  const requestMagicLinkMutation = useMutation({
    mutationFn: async (userData: SignupData) => {
      setIsSubmitting(true);
      setShowRetryButton(false);
      setLastError(null);
      
      // Check age before submission
      const currentYear = new Date().getFullYear();
      const age = currentYear - userData.birthYear;
      
      if (age < 15) {
        setLocation("/age-restriction");
        return;
      }

      const finalData = userData;
      
      // Retry logic with exponential backoff
      const MAX_RETRIES = 3;
      const RETRY_DELAYS = [1000, 2000, 4000]; // 1s, 2s, 4s
      
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          if (attempt > 0) {
            // Wait before retry
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS[attempt - 1]));
          }
          
          const response = await apiRequest("POST", "/api/auth/signup", finalData);
          setRetryCount(0); // Reset on success
          return response.json();
        } catch (error: any) {
          const isLastAttempt = attempt === MAX_RETRIES;
          const isRetryable = isRetryableError(error);
          
          if (isLastAttempt || !isRetryable) {
            setRetryCount(attempt);
            throw error;
          }
          
          // Continue to next retry attempt
          setRetryCount(attempt + 1);
        }
      }
    },
    onSuccess: async (data) => {
      if (!data) return; // Age restriction redirect case
      
      // Analytics: Track successful signup submission
      try {
        await apiRequest("POST", "/api/analytics/track", {
          event: "signup_submitted",
          data: { user_id: data.user?.id }
        });
      } catch (error) {
        console.error('Failed to track signup_submitted event:', error);
      }
      
      // Refresh user data since session is now established
      const { queryClient } = await import("@/lib/queryClient");
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      toast({
        title: "Welcome to The Grind!",
        description: "Your account has been created successfully! Let's establish your baseline.",
      });
      
      // Route directly to baseline screen on app subdomain - frictionless flow
      if (import.meta.env.PROD) {
        // Production: redirect to app subdomain
        window.location.href = "https://app.grindtestprep.com/baseline";
      } else {
        // Development: stay on same domain
        setLocation("/baseline");
      }
    },
    onError: (error: any) => {
      setIsSubmitting(false);
      setLastError(error.message || "Failed to create account");
      
      // Check if it's a duplicate email error
      const isDuplicateEmail = error.message?.includes("already exists") || error.message?.includes("sign in instead");
      
      if (isDuplicateEmail) {
        showWarning(
          "Account already exists",
          "An account with this email already exists. Let's get you signed in instead.",
          "warning"
        );
        // Automatically redirect to signin after showing warning
        setTimeout(() => {
          setLocation("/auth/signin");
        }, 2000);
      } else if (isRetryableError(error)) {
        // Show retry button for network errors
        setShowRetryButton(true);
        toast({
          title: "Connection issue detected",
          description: `Signup failed after ${retryCount + 1} attempts. Check your connection and try again.`,
          variant: "destructive",
        });
      } else {
        // Show regular error for validation issues
        showWarning(
          "Signup failed",
          error.message || "Failed to create account",
          "error"
        );
      }
    },
  });

  // Generate a new CAPTCHA question
  const generateCaptcha = () => {
    const num1 = Math.floor(Math.random() * 10) + 1;
    const num2 = Math.floor(Math.random() * 10) + 1;
    const answer = num1 + num2;
    setCaptchaQuestion(`${num1} + ${num2} = ?`);
    setCaptchaAnswer(answer);
  };

  // Generate CAPTCHA on component mount
  useEffect(() => {
    generateCaptcha();
  }, []);

  const onSubmit = async (data: SignupData) => {
    // Verify CAPTCHA before submission
    if (data.captchaAnswer !== captchaAnswer) {
      toast({
        title: "CAPTCHA failed",
        description: "Please solve the math problem correctly",
        variant: "destructive",
      });
      generateCaptcha(); // Generate new question
      form.setValue("captchaAnswer", undefined as any);
      return;
    }

    // Analytics: Track signup attempt started
    try {
      await apiRequest("POST", "/api/analytics/track", {
        event: "signup_started",
        data: { email: data.email }
      });
    } catch (error) {
      console.error('Failed to track signup_started event:', error);
    }

    // Remove CAPTCHA from submission data
    const { captchaAnswer: _, ...submitData } = data;
    requestMagicLinkMutation.mutate(submitData as SignupData);
  };


  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-purple-800 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-lg mx-auto mb-6">
            <img 
              src="/square-logo.png" 
              alt="The Grind Logo" 
              className="w-full h-full object-cover"
              data-testid="img-signup-logo"
            />
          </div>
          
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Start Your Journey</h1>
          <p className="text-gray-600">
            Join thousands of students crushing their SAT prep goals.
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" data-testid="form-signup">
            {/* Line 1: First Name, Email */}
            <div className="grid grid-cols-1 gap-4">
              <FormField
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-gray-900 font-bold">First Name *</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="First name"
                        className="border-gray-200 focus:border-purple-500 focus:ring-purple-500"
                        data-testid="input-first-name"
                        disabled={requestMagicLinkMutation.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-gray-900 font-bold">Email Address *</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        placeholder="Email address"
                        className="border-gray-200 focus:border-purple-500 focus:ring-purple-500"
                        data-testid="input-email"
                        disabled={requestMagicLinkMutation.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Birth Year */}
            <FormField
              control={form.control}
              name="birthYear"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-gray-900 font-bold">What year were you born? *</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      placeholder="e.g. 2008"
                      className="border-gray-200 focus:border-purple-500 focus:ring-purple-500"
                      data-testid="input-birth-year"
                      disabled={requestMagicLinkMutation.isPending}
                      value={field.value || ""}
                      onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* CAPTCHA */}
            <FormField
              control={form.control}
              name="captchaAnswer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-gray-900 font-bold">Security Check *</FormLabel>
                  <div className="flex items-center space-x-4">
                    <div className="bg-gray-100 border border-gray-200 rounded-lg px-4 py-2 font-mono text-lg">
                      {captchaQuestion}
                    </div>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="Answer"
                        className="w-24 border-gray-200 focus:border-purple-500 focus:ring-purple-500"
                        data-testid="input-captcha-answer"
                        disabled={requestMagicLinkMutation.isPending}
                        onChange={(e) => {
                          const value = e.target.value.replace(/[^0-9]/g, '');
                          field.onChange(value ? parseInt(value) : undefined);
                        }}
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Terms Agreement */}
            <FormField
              control={form.control}
              name="agreeTerms"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={requestMagicLinkMutation.isPending}
                      data-testid="checkbox-agree-terms"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="text-sm text-gray-700">
                      I agree to The Grind's{" "}
                      <a href="/terms-of-service" className="text-purple-600 hover:underline" target="_blank">
                        Terms of Service
                      </a>{" "}
                      and{" "}
                      <a href="/privacy-policy" className="text-purple-600 hover:underline" target="_blank">
                        Privacy Policy
                      </a>
                      .
                    </FormLabel>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />

            {/* Submit Button or Retry Section */}
            {showRetryButton ? (
              <div className="space-y-3">
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-center space-x-2 text-red-800 mb-2">
                    <span className="font-semibold">Connection Issue</span>
                  </div>
                  <p className="text-sm text-red-700 mb-3">
                    Signup failed after {retryCount + 1} attempts. Please check your internet connection and try again.
                  </p>
                  <div className="flex space-x-3">
                    <Button
                      onClick={() => {
                        const formData = form.getValues();
                        requestMagicLinkMutation.mutate(formData);
                      }}
                      className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-6 py-2 rounded-lg"
                      disabled={requestMagicLinkMutation.isPending}
                      data-testid="button-retry-signup"
                    >
                      {requestMagicLinkMutation.isPending ? "Retrying..." : "Try Again"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowRetryButton(false);
                        setLastError(null);
                        setRetryCount(0);
                      }}
                      className="border-gray-300 text-gray-700 hover:bg-gray-50 px-6 py-2 rounded-lg"
                      data-testid="button-edit-form"
                    >
                      Edit Form
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <Button
                type="submit"
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl transition duration-200"
                disabled={requestMagicLinkMutation.isPending || isSubmitting}
                data-testid="button-submit-signup"
              >
                {requestMagicLinkMutation.isPending || isSubmitting 
                  ? (retryCount > 0 ? `Retrying... (attempt ${retryCount + 1})` : "Creating Account...")
                  : "Create Account & Start Assessment"
                }
              </Button>
            )}

            {/* Sign In Link */}
            <div className="text-center">
              <p className="text-gray-600">
                Already have an account?{" "}
                <a href="/auth/signin" className="text-purple-600 hover:underline font-semibold">
                  Sign In
                </a>
              </p>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}