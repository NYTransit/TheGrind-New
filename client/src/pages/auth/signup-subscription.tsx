import { useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Crown, Star, Shield, Search } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useMutation } from "@tanstack/react-query";

// Twitter conversion tracking types
declare global {
  interface Window {
    twq: (action: string, eventId: string, options?: { conversion_id?: string | null }) => void;
  }
}

// Form validation schema - matching the real signup page
const signupSchema = z.object({
  firstName: z.string().min(1, "First name is required").trim(),
  email: z.string().email("Valid email address is required").trim(),
  schoolName: z.string().optional(),
  birthYear: z.number().min(1900, "Valid birth year is required").max(new Date().getFullYear() - 13, "You must be at least 13 years old"),
  grade: z.string().optional(), // Made optional
  plannedSatDate: z.string().optional(), // Made optional
  takenSatsBefore: z.string().optional(),
  agreeTerms: z.boolean().refine(val => val === true, "You must agree to the terms and conditions"),
});

type SignupFormData = z.infer<typeof signupSchema>;

const GRADES = [
  { value: "9th", label: "9th Grade" },
  { value: "10th", label: "10th Grade" },
  { value: "11th", label: "11th Grade" },
  { value: "12th", label: "12th Grade" },
  { value: "other", label: "Other" },
];

const SAT_DATES = [
  { value: "2025-09-13", label: "September 13, 2025" },
  { value: "2025-10-04", label: "October 4, 2025" },
  { value: "2025-11-08", label: "November 8, 2025" },
  { value: "2025-12-06", label: "December 6, 2025" },
  { value: "2026-03-14", label: "March 14, 2026" },
  { value: "2026-05-02", label: "May 2, 2026" },
  { value: "2026-06-06", label: "June 6, 2026" },
  { value: "custom", label: "Custom Date" },
];

interface PlanConfig {
  id: string;
  name: string;
  price: string;
  billingCycle: string;
  originalPrice?: string;
  badge?: string;
  features: string[];
  stripePriceId: string;
  mode: "subscription" | "payment";
}

const PLANS: Record<string, PlanConfig> = {
  monthly: {
    id: "monthly",
    name: "Monthly",
    price: "$24.99",
    billingCycle: "per month",
    features: ["Unlimited practice questions", "Personalized baseline", "Progress tracking", "AI-powered insights"],
    stripePriceId: import.meta.env.VITE_STRIPE_MONTHLY_PRICE_ID || "price_1RwHBDE3IIkwgjbJcmi25HOH",
    mode: "subscription"
  },
  annual: {
    id: "annual", 
    name: "Annual",
    price: "$99",
    billingCycle: "per year",
    originalPrice: "$299.88",
    badge: "67% OFF",
    features: ["Everything in Monthly", "Priority support", "Advanced analytics", "Early feature access"],
    stripePriceId: import.meta.env.VITE_STRIPE_ANNUAL_PRICE_ID || "price_1RwHCGE3IIkwgjbJvfEhPx9r",
    mode: "payment"
  },
  discount: {
    id: "discount",
    name: "Limited Time",
    price: "$49",
    billingCycle: "per year",
    originalPrice: "$299.88",
    badge: "83% OFF",
    features: ["Everything in Annual", "Bonus practice sets", "1-on-1 coaching session", "SAT strategy guide"],
    stripePriceId: import.meta.env.VITE_STRIPE_DISCOUNT_PRICE_ID || "price_1RwHDuE3IIkwgjbJXJv4DvRW",
    mode: "payment"
  }
};

export default function SignupSubscription() {
  const [, setLocation] = useLocation();
  const [match] = useRoute("/auth/signup-subscription");
  const [isLoading, setIsLoading] = useState(false);

  // Extract plan from URL params
  const urlParams = new URLSearchParams(window.location.search);
  const planId = urlParams.get("plan") || "monthly";
  const selectedPlan = PLANS[planId] || PLANS.monthly;

  const form = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      firstName: "",
      email: "",
      schoolName: "",
      birthYear: undefined,
      grade: "",
      plannedSatDate: "",
      takenSatsBefore: "",
      agreeTerms: false,
    },
  });

  // Mutation to create checkout session
  const createCheckoutMutation = useMutation({
    mutationFn: async (formData: SignupFormData) => {
      const response = await apiRequest("POST", "/api/stripe/create-checkout", {
        plan: selectedPlan.id,
        stripePriceId: selectedPlan.stripePriceId,
        mode: selectedPlan.mode,
        email: formData.email,
        firstName: formData.firstName,
        birthYear: formData.birthYear,
        grade: formData.grade,
        zipCode: "00000", // Default zip since it's not required in new form
        successUrl: `${window.location.hostname.includes('localhost') ? window.location.origin : 'https://app.grindtestprep.com'}/success?session_id={CHECKOUT_SESSION_ID}&email=${encodeURIComponent(formData.email)}`,
        cancelUrl: `${window.location.hostname.includes('localhost') ? window.location.origin : 'https://app.grindtestprep.com'}/cancel`,
      });
      return response.json();
    },
    onSuccess: (data) => {
      // Twitter conversion tracking event
      if (typeof window !== 'undefined' && (window as any).twq) {
        (window as any).twq('event', 'tw-qcmi5-qcmi7', {
          conversion_id: null // use this to pass a unique ID for the conversion event for deduplication (e.g. order id '1a2b3c')
        });
      }
      
      // Redirect to Stripe Checkout
      window.location.href = data.checkoutUrl;
    },
    onError: (error) => {
      console.error("Checkout creation failed:", error);
      setIsLoading(false);
    },
  });

  const onSubmit = async (data: SignupFormData) => {
    // Age validation
    const currentYear = new Date().getFullYear();
    const age = currentYear - data.birthYear;
    
    if (age < 13) {
      form.setError("birthYear", {
        message: "You must be at least 13 years old to use The Grind"
      });
      return;
    }

    setIsLoading(true);
    createCheckoutMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Plan Summary */}
        <div className="lg:order-2">
          <Card className="sticky top-4">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-yellow-500" />
                <CardTitle>Your Plan</CardTitle>
              </div>
              <CardDescription>Start your SAT prep journey today</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 border rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-lg">{selectedPlan.name}</h3>
                  {selectedPlan.badge && (
                    <Badge variant="destructive" className="bg-red-500">
                      {selectedPlan.badge}
                    </Badge>
                  )}
                </div>
                
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-2xl font-bold text-blue-600">{selectedPlan.price}</span>
                  <span className="text-sm text-gray-600">{selectedPlan.billingCycle}</span>
                  {selectedPlan.originalPrice && (
                    <span className="text-sm text-gray-500 line-through">{selectedPlan.originalPrice}</span>
                  )}
                </div>

                <ul className="space-y-2">
                  {selectedPlan.features.map((feature, index) => (
                    <li key={index} className="flex items-center gap-2 text-sm">
                      <Star className="h-4 w-4 text-yellow-500 fill-current" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Shield className="h-4 w-4" />
                <span>Secure payment powered by Stripe</span>
              </div>

              <div className="text-sm text-gray-500 text-center">
                {selectedPlan.mode === "subscription" ? (
                  "Billed monthly. Renews automatically until canceled."
                ) : (
                  "One-time payment. No recurring charges."
                )}
              </div>


            </CardContent>
          </Card>
        </div>

        {/* Signup Form */}
        <div className="lg:order-1">
          <Card>
            <CardHeader>
              <CardTitle>Create Your Account</CardTitle>
              <CardDescription>
                Enter your details to get started with your {selectedPlan.name} plan
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  
                  {/* First Name & Email Address */}
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>First Name *</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="First name" 
                              {...field} 
                              data-testid="input-firstName"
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
                          <FormLabel>Email Address *</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Email address" 
                              type="email" 
                              {...field} 
                              data-testid="input-email"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* School Name */}
                  <FormField
                    control={form.control}
                    name="schoolName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>School Name</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                            <Input 
                              placeholder="Start typing your school name..." 
                              {...field} 
                              className="pl-10"
                              data-testid="input-school-name"
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Grade & Birth Year */}
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="grade"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>What grade are you in?</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-grade">
                                <SelectValue placeholder="Grade level" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {GRADES.map((grade) => (
                                <SelectItem key={grade.value} value={grade.value}>
                                  {grade.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="birthYear"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>What year were you born? *</FormLabel>
                          <FormControl>
                            <Input 
                              type="text" 
                              inputMode="numeric"
                              pattern="[0-9]{4}"
                              placeholder="e.g. 2008"
                              {...field}
                              onChange={(e) => {
                                const value = e.target.value.replace(/\D/g, ''); // Only allow digits
                                if (value.length <= 4) {
                                  field.onChange(value ? parseInt(value) : undefined);
                                }
                              }}
                              value={field.value ? field.value.toString() : ''}
                              data-testid="input-birthYear"
                              className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Planned SAT Date & Taken SATs Before */}
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="plannedSatDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Planned SAT Test Date</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-sat-date">
                                <SelectValue placeholder="Test date" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {SAT_DATES.map((date) => (
                                <SelectItem key={date.value} value={date.value}>
                                  {date.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="takenSatsBefore"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Taken SATs Before?</FormLabel>
                          <FormControl>
                            <RadioGroup 
                              onValueChange={field.onChange} 
                              value={field.value} 
                              className="flex flex-row space-x-6"
                              data-testid="radio-taken-sats"
                            >
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="no" id="taken-sats-no" />
                                <label htmlFor="taken-sats-no" className="text-sm font-medium">No</label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="yes" id="taken-sats-yes" />
                                <label htmlFor="taken-sats-yes" className="text-sm font-medium">Yes</label>
                              </div>
                            </RadioGroup>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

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
                            data-testid="checkbox-terms"
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel className="text-sm">
                            I agree to the{" "}
                            <a 
                              href="/terms-of-service" 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 underline"
                              data-testid="link-terms"
                            >
                              Terms of Service
                            </a>
                            {" "}and{" "}
                            <a 
                              href="/privacy-policy" 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 underline"
                              data-testid="link-privacy"
                            >
                              Privacy Policy
                            </a>
                            {" "}*
                          </FormLabel>
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />

                  {/* Submit Button */}
                  <Button 
                    type="submit" 
                    className="w-full"
                    disabled={isLoading}
                    data-testid="button-continue-payment"
                  >
                    {isLoading ? "Creating account..." : `Continue to Payment - ${selectedPlan.price}`}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}