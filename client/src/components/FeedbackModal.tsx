import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Lightbulb, Upload, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface FeedbackModalProps {
  children?: React.ReactNode;
}

export function FeedbackModal({ children }: FeedbackModalProps) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("I think you guys should add this:\n\n");
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      // Check file size (limit to 10MB)
      if (selectedFile.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select a file smaller than 10MB",
          variant: "destructive",
        });
        return;
      }
      setFile(selectedFile);
    }
  };

  const removeFile = () => {
    setFile(null);
    // Reset the input
    const input = document.getElementById('file-input') as HTMLInputElement;
    if (input) input.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!description.trim() || description.trim() === "I think you guys should add this:") {
      toast({
        title: "Please describe your idea",
        description: "We'd love to hear what you have in mind!",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // For now, send as JSON. File upload can be added later when needed
      console.log('🔄 Submitting feedback:', { description: description.substring(0, 50) + '...' });

      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ description }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('❌ Feedback submission failed:', { 
          status: response.status, 
          statusText: response.statusText,
          error: errorData 
        });
        throw new Error(`HTTP ${response.status}: ${errorData.message || response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Feedback submitted successfully:', result);

      toast({
        title: "Feedback sent!",
        description: "Thanks for your idea! Our team will review it soon.",
      });

      // Reset form
      setDescription("I think you guys should add this:\n\n");
      setFile(null);
      removeFile();
      setOpen(false);
    } catch (error) {
      console.error('Feedback submission error:', error);
      toast({
        title: "Error sending feedback",
        description: "Please try again or email us directly at support@grindtestprep.com",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button
            variant="outline"
            size="sm"
            className="flex items-center space-x-2"
            data-testid="button-feedback"
          >
            <Lightbulb size={16} />
            <span>Got an Idea?</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Lightbulb className="text-yellow-500" size={20} />
            <span>Share Your Idea</span>
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="description">What feature would you like to see?</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[120px] resize-none"
              placeholder="I think you guys should add this:

Tell us about your idea..."
              data-testid="textarea-description"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="file-input">Screenshot or file (optional)</Label>
            <div className="flex items-center space-x-2">
              <Input
                id="file-input"
                type="file"
                accept="image/*,.pdf,.doc,.docx"
                onChange={handleFileChange}
                className="hidden"
                data-testid="input-file"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => document.getElementById('file-input')?.click()}
                className="flex items-center space-x-2"
                data-testid="button-upload"
              >
                <Upload size={16} />
                <span>Choose File</span>
              </Button>
              {file && (
                <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                  <span className="truncate max-w-[200px]" data-testid="text-filename">
                    {file.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={removeFile}
                    className="h-6 w-6 p-0"
                    data-testid="button-remove-file"
                  >
                    <X size={14} />
                  </Button>
                </div>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Images, PDFs, and documents up to 10MB
            </p>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              data-testid="button-cancel"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              data-testid="button-submit"
            >
              {isSubmitting ? "Sending..." : "Send Feedback"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}