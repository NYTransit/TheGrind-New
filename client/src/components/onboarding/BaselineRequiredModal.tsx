import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { useState } from "react";

interface BaselineRequiredModalProps {
  isOpen: boolean;
  onStartBaseline: () => void;
  onClose?: () => void;
}

export function BaselineRequiredModal({ isOpen, onStartBaseline, onClose }: BaselineRequiredModalProps) {
  const [, setLocation] = useLocation();
  const [showExplanation, setShowExplanation] = useState(false);

  const handleStartBaseline = () => {
    onStartBaseline();
    setLocation("/baseline");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="max-w-md mx-auto bg-white rounded-xl border-0 p-0 overflow-hidden"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {/* Header with Grind logo and blue bar */}
        <div className="bg-blue-600 text-white p-4 text-center">
          <div className="w-12 h-12 mx-auto mb-2 bg-white rounded-full flex items-center justify-center">
            <img src="/square-logo.png" alt="The Grind" className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold" data-testid="modal-title">
            Welcome to The Grind
          </h2>
        </div>

        {/* Main content */}
        <div className="p-6 text-center">
          {!showExplanation ? (
            <>
              <div className="text-gray-800 mb-6 space-y-3">
                <p className="text-base leading-relaxed">
                  Before you start leveling up, we gotta set your Baseline.
                </p>
                <p className="text-base leading-relaxed">
                  It's like snapping your Day 1 pic — so you can see how far you've come.
                </p>
                <p className="text-base leading-relaxed font-medium">
                  Knock this out once and the app unlocks everything to get you ready for the SAT.
                </p>
              </div>

              <div className="space-y-4">
                <Button 
                  onClick={handleStartBaseline}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 text-lg"
                  data-testid="button-start-baseline"
                >
                  Start My Baseline
                </Button>
                
                <button 
                  onClick={() => setShowExplanation(true)}
                  className="w-full text-sm text-gray-500 hover:text-gray-700 underline"
                  data-testid="link-what-is-baseline"
                >
                  What's a Baseline?
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-gray-800 mb-6 text-center">
                <h3 className="text-lg font-bold mb-3">What's a Baseline?</h3>
                <p className="text-base leading-relaxed mb-3">
                  It's just your starting point. Quick run, then you're in.
                </p>
                <p className="text-sm text-gray-600">
                  Takes about 10-15 minutes. We'll ask you some English and Math questions to figure out where you're at right now.
                </p>
              </div>

              <div className="space-y-3">
                <Button 
                  onClick={handleStartBaseline}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3"
                  data-testid="button-start-baseline-explanation"
                >
                  Got it, let's do this
                </Button>
                
                <button 
                  onClick={() => setShowExplanation(false)}
                  className="w-full text-sm text-gray-500 hover:text-gray-700"
                  data-testid="button-back-to-main"
                >
                  ← Back
                </button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}