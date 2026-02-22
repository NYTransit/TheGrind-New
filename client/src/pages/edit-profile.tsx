import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ArrowLeft, Save, CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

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

export default function EditProfile() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    firstName: "",
    grade: "",
    schoolId: "",
    plannedSatDate: "",
    customSatDate: null as Date | null,
  });
  
  const [showCustomDate, setShowCustomDate] = useState(false);

  // Get schools for dropdown
  const { data: schools = [] } = useQuery({
    queryKey: ["/api/schools"],
  });

  // No longer need to fetch SAT dates from API - using static array

  // Initialize form with user data
  useEffect(() => {
    if (user) {
      setFormData({
        firstName: user.firstName || "",
        grade: user.grade || "",
        schoolId: user.schoolId || "",
        plannedSatDate: user.plannedSatDate || "",
        customSatDate: null, // Will be handled separately if needed
      });
      
      // Set custom date visibility based on saved value
      if (user.plannedSatDate === "custom") {
        setShowCustomDate(true);
      }
    }
  }, [user]);

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      // Convert form data to API format
      const apiData = {
        firstName: data.firstName,
        grade: data.grade,
        schoolId: data.schoolId,
        plannedSatDate: data.plannedSatDate,
        customSatDate: data.customSatDate ? data.customSatDate.toISOString().split('T')[0] : null,
      };
      const response = await apiRequest("PUT", "/api/profile", apiData);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile updated",
        description: "Your profile has been successfully updated.",
      });
      // Invalidate user data to refresh
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      setLocation("/settings");
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update profile",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.firstName.trim()) {
      toast({
        title: "Validation Error",
        description: "First name is required",
        variant: "destructive",
      });
      return;
    }
    
    // Removed last name validation since it's not in the schema

    if (!formData.grade) {
      toast({
        title: "Validation Error",
        description: "Grade is required",
        variant: "destructive",
      });
      return;
    }

    updateProfileMutation.mutate(formData);
  };

  const getInitials = () => {
    const first = formData.firstName.charAt(0).toUpperCase();
    // Use username if no firstName, or just show first initial if no second name
    const second = user?.username?.charAt(0).toUpperCase() || '';
    return first ? `${first}${second}` : user?.username?.substring(0, 2).toUpperCase() || 'US';
  };

  if (!user) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 pb-24">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/settings")}
            className="text-white hover:bg-white/10 mr-4"
            data-testid="button-back"
          >
            <ArrowLeft size={16} className="mr-2" />
            Back to Settings
          </Button>
          <h1 className="text-3xl font-bold text-white">Edit Profile</h1>
        </div>

        <div className="max-w-2xl mx-auto">
          <Card>
            <CardHeader className="text-center pb-6">
              <div className="flex justify-center mb-4">
                <Avatar className="w-24 h-24">
                  <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-600 text-white text-2xl font-bold">
                    {getInitials()}
                  </AvatarFallback>
                </Avatar>
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                Update Your Information
              </CardTitle>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Name Field */}
                <div className="space-y-2">
                  <Label htmlFor="firstName" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    First Name *
                  </Label>
                  <Input
                    id="firstName"
                    type="text"
                    value={formData.firstName}
                    onChange={(e) => setFormData({...formData, firstName: e.target.value})}
                    className="w-full"
                    data-testid="input-first-name"
                  />
                </div>

                {/* Grade */}
                <div className="space-y-2">
                  <Label htmlFor="grade" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Current Grade *
                  </Label>
                  <Select value={formData.grade} onValueChange={(value) => setFormData({...formData, grade: value})}>
                    <SelectTrigger data-testid="select-grade">
                      <SelectValue placeholder="Select your grade" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="9">9th Grade</SelectItem>
                      <SelectItem value="10">10th Grade</SelectItem>
                      <SelectItem value="11">11th Grade</SelectItem>
                      <SelectItem value="12">12th Grade</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* School */}
                <div className="space-y-2">
                  <Label htmlFor="school" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    School (Optional)
                  </Label>
                  <Input
                    id="school"
                    type="text"
                    placeholder="Enter your school name"
                    value={user?.schoolName || ""}
                    disabled
                    className="w-full bg-gray-50 dark:bg-gray-800 text-gray-500"
                    data-testid="input-school"
                  />
                  <p className="text-xs text-gray-500">Contact support to update your school information</p>
                </div>



                {/* SAT Test Date */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    When are you planning to take the SAT?
                  </Label>
                  <Select 
                    value={formData.plannedSatDate} 
                    onValueChange={(value) => {
                      setFormData({...formData, plannedSatDate: value});
                      if (value === "custom") {
                        setShowCustomDate(true);
                      } else {
                        setShowCustomDate(false);
                        setFormData(prev => ({...prev, customSatDate: null}));
                      }
                    }}
                  >
                    <SelectTrigger data-testid="select-sat-date">
                      <SelectValue placeholder="Select your target SAT date" />
                    </SelectTrigger>
                    <SelectContent>
                      {SAT_DATES.map((date) => (
                        <SelectItem key={date.value} value={date.value}>
                          {date.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Custom SAT Date (if custom is selected) */}
                {showCustomDate && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Select your custom SAT date
                    </Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !formData.customSatDate && "text-muted-foreground"
                          )}
                          data-testid="button-custom-sat-date"
                        >
                          {formData.customSatDate ? (
                            format(formData.customSatDate, "PPP")
                          ) : (
                            <span>Pick a date</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={formData.customSatDate || undefined}
                          onSelect={(date) => setFormData({...formData, customSatDate: date || null})}
                          disabled={(date) =>
                            date < new Date() || date < new Date("1900-01-01")
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                )}

                {/* Submit Button */}
                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 rounded-lg transition-all duration-200"
                  disabled={updateProfileMutation.isPending}
                  data-testid="button-save-profile"
                >
                  {updateProfileMutation.isPending ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Saving...
                    </div>
                  ) : (
                    <div className="flex items-center justify-center">
                      <Save size={16} className="mr-2" />
                      Save Changes
                    </div>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}