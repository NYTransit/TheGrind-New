import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";

// Official SAT national test dates for the next 18 months
const OFFICIAL_SAT_DATES = [
  { date: "2025-03-08", label: "March 8, 2025" },
  { date: "2025-05-03", label: "May 3, 2025" },
  { date: "2025-06-07", label: "June 7, 2025" },
  { date: "2025-08-23", label: "August 23, 2025" },
  { date: "2025-10-04", label: "October 4, 2025" },
  { date: "2025-11-01", label: "November 1, 2025" },
  { date: "2025-12-06", label: "December 6, 2025" },
  { date: "2026-03-14", label: "March 14, 2026" },
  { date: "2026-05-02", label: "May 2, 2026" },
  { date: "2026-06-06", label: "June 6, 2026" },
];

interface SatTestDatePromptProps {
  contextLocation: string;
  onSaved?: (date: string) => void;
}

interface User {
  satTestDate?: string;
  satTestDateSource?: "national" | "custom";
  satTestDateSetAt?: string;
}

export default function SatTestDatePrompt({ contextLocation, onSaved }: SatTestDatePromptProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<string>("");
  const [customDate, setCustomDate] = useState<string>("");
  const [error, setError] = useState<string>("");
  const { toast } = useToast();

  // Fetch current user data
  const { data: user } = useQuery<User>({
    queryKey: ['/api/auth/user'],
    retry: false
  });

  // Save SAT test date mutation
  const saveDateMutation = useMutation({
    mutationFn: async (dateData: { date: string; source: "national" | "custom" }) => {
      const response = await fetch('/api/user/sat-test-date', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sat_test_date: dateData.date,
          sat_test_date_source: dateData.source,
          context_location: contextLocation
        })
      });
      if (!response.ok) {
        throw new Error('Could not save. Try again.');
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      setIsModalOpen(false);
      setSelectedPreset("");
      setCustomDate("");
      setError("");
      onSaved?.(data.sat_test_date);
      toast({
        title: "SAT test date saved",
        description: "Your test date has been updated successfully.",
      });
    },
    onError: (error: any) => {
      setError(error.message || "Could not save. Try again.");
    }
  });

  // Check if date is valid (not in past, within 18 months)
  const validateDate = (dateStr: string): boolean => {
    if (!dateStr) return false;
    
    const date = new Date(dateStr);
    const today = new Date();
    const maxDate = new Date();
    maxDate.setMonth(maxDate.getMonth() + 18);
    
    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);
    
    return date >= today && date <= maxDate;
  };

  const getSelectedDate = (): string => {
    // Prefer custom date if both are set
    if (customDate && selectedPreset) {
      return customDate;
    }
    return customDate || selectedPreset;
  };

  const handleSave = () => {
    const finalDate = getSelectedDate();
    
    if (!finalDate) {
      setError("Please select a test date.");
      return;
    }
    
    if (!validateDate(finalDate)) {
      setError("Please choose a future date.");
      return;
    }

    setError("");
    const source = selectedPreset && !customDate ? "national" : "custom";
    saveDateMutation.mutate({ date: finalDate, source });
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setSelectedPreset("");
    setCustomDate("");
    setError("");
  };

  const formatDisplayDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const isDateInPast = (dateStr: string): boolean => {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    date.setHours(0, 0, 0, 0);
    return date < today;
  };

  // If user has no SAT test date, show the prompt button
  if (!user?.satTestDate) {
    return (
      <>
        <Button 
          onClick={() => setIsModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-8 text-lg rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 flex items-center gap-3"
          data-testid={`button-set-sat-date-${contextLocation}`}
        >
          <Calendar className="h-5 w-5 text-white" />
          Set your SAT test date
        </Button>

        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="sm:max-w-md" onEscapeKeyDown={handleCancel}>
            <DialogHeader>
              <DialogTitle>Set your SAT test date</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Pick your scheduled test date. You can edit this later in Profile.
              </p>

              {/* Official test dates dropdown */}
              <div className="space-y-2">
                <Label htmlFor="preset-date">Official SAT test dates</Label>
                <Select 
                  value={selectedPreset} 
                  onValueChange={(value) => {
                    setSelectedPreset(value);
                    setError("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an official test date" />
                  </SelectTrigger>
                  <SelectContent>
                    {OFFICIAL_SAT_DATES.map((testDate) => (
                      <SelectItem key={testDate.date} value={testDate.date}>
                        {testDate.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Custom date picker */}
              <div className="space-y-2">
                <Label htmlFor="custom-date">Or enter a custom date (school-day administration)</Label>
                <Input
                  id="custom-date"
                  type="date"
                  value={customDate}
                  onChange={(e) => {
                    setCustomDate(e.target.value);
                    setError("");
                  }}
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 text-sm text-red-600">
                  <AlertCircle className="h-4 w-4" />
                  {error}
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button 
                  onClick={handleSave}
                  disabled={!getSelectedDate() || saveDateMutation.isPending}
                  className="flex-1"
                  data-testid="button-save-sat-date"
                >
                  {saveDateMutation.isPending ? "Saving..." : "Save date"}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={handleCancel}
                  disabled={saveDateMutation.isPending}
                  data-testid="button-cancel-sat-date"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // If user has a SAT test date, show it with edit option
  const testDate = user.satTestDate;
  const isPastDate = isDateInPast(testDate);

  return (
    <>
      <div className="flex items-center gap-2 text-sm">
        <Calendar className="h-4 w-4" />
        <span>SAT test date: {formatDisplayDate(testDate)}</span>
        {isPastDate && (
          <span className="text-amber-600 text-xs">Date has passed</span>
        )}
        <Button 
          variant="link" 
          className="h-auto p-0 text-blue-600"
          onClick={() => setIsModalOpen(true)}
          data-testid={`button-edit-sat-date-${contextLocation}`}
        >
          Edit
        </Button>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md" onEscapeKeyDown={handleCancel}>
          <DialogHeader>
            <DialogTitle>Set your SAT test date</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Pick your scheduled test date. You can edit this later in Profile.
            </p>

            {/* Official test dates dropdown */}
            <div className="space-y-2">
              <Label htmlFor="preset-date">Official SAT test dates</Label>
              <Select 
                value={selectedPreset} 
                onValueChange={(value) => {
                  setSelectedPreset(value);
                  setError("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select an official test date" />
                </SelectTrigger>
                <SelectContent>
                  {OFFICIAL_SAT_DATES.map((testDate) => (
                    <SelectItem key={testDate.date} value={testDate.date}>
                      {testDate.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Custom date picker */}
            <div className="space-y-2">
              <Label htmlFor="custom-date">Or enter a custom date (school-day administration)</Label>
              <Input
                id="custom-date"
                type="date"
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value);
                  setError("");
                }}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-red-600">
                <AlertCircle className="h-4 w-4" />
                {error}
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button 
                onClick={handleSave}
                disabled={!getSelectedDate() || saveDateMutation.isPending}
                className="flex-1"
                data-testid="button-save-sat-date"
              >
                {saveDateMutation.isPending ? "Saving..." : "Save date"}
              </Button>
              <Button 
                variant="outline" 
                onClick={handleCancel}
                disabled={saveDateMutation.isPending}
                data-testid="button-cancel-sat-date"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}