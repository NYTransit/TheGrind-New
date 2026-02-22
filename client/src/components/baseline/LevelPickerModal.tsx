import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Target, Brain, Rocket } from "lucide-react";

interface LevelPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: "math" | "english";
  onLevelSelected: (level: 500 | 600 | 700) => void;
}

export default function LevelPickerModal({ 
  isOpen, 
  onClose, 
  subject, 
  onLevelSelected 
}: LevelPickerModalProps) {
  const [selectedLevel, setSelectedLevel] = useState<500 | 600 | 700 | null>(null);

  const handleLevelSelect = (level: 500 | 600 | 700) => {
    setSelectedLevel(level);
  };

  const handleStartBaseline = () => {
    if (selectedLevel) {
      onLevelSelected(selectedLevel);
    }
  };

  const handleClose = () => {
    setSelectedLevel(null);
    onClose();
  };

  const subjectName = subject === "math" ? "Math" : "English";

  const levelOptions = [
    {
      level: 500 as const,
      title: "500 level",
      subtitle: "Basics to build confidence",
      description: "Start with basic concepts and build your confidence",
      icon: "📘",
      color: "text-blue-600",
      bgColor: "bg-blue-50 hover:bg-blue-100",
      borderColor: "border-blue-200"
    },
    {
      level: 600 as const,
      title: "600 level", 
      subtitle: "Standard SAT practice",
      description: "Standard SAT level questions to assess your current skills",
      icon: "🧩",
      color: "text-purple-600", 
      bgColor: "bg-purple-50 hover:bg-purple-100",
      borderColor: "border-purple-200"
    },
    {
      level: 700 as const,
      title: "700 level",
      subtitle: "Tough problems to test mastery", 
      description: "Advanced problems that test your mastery",
      icon: "🚀",
      color: "text-orange-600",
      bgColor: "bg-orange-50 hover:bg-orange-100", 
      borderColor: "border-orange-200"
    }
  ];

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent 
        className="max-w-lg w-full mx-4 bg-white"
        onInteractOutside={(e) => e.preventDefault()}
        data-testid="modal-level-picker"
      >
        <DialogHeader className="text-center pb-2">
          <DialogTitle className="text-2xl font-bold text-gray-900">
            Mission 1: {subjectName}
          </DialogTitle>
          <p className="text-gray-600 mt-2">
            This quick baseline sets your level and personalizes your plan.
          </p>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              Where would you like to start?
            </h3>
          </div>

          <div className="space-y-3">
            {levelOptions.map((option) => {
              const isSelected = selectedLevel === option.level;
              
              return (
                <Card
                  key={option.level}
                  className={`cursor-pointer transition-all duration-200 ${
                    isSelected 
                      ? `${option.bgColor.replace('hover:', '')} ${option.borderColor} border-2 shadow-lg` 
                      : `bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300 border`
                  }`}
                  onClick={() => handleLevelSelect(option.level)}
                  data-testid={`card-level-${option.level}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start space-x-4">
                      <div className="flex-shrink-0 text-2xl">
                        {option.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className={`font-semibold ${isSelected ? option.color : 'text-gray-700'}`}>
                            {option.title}
                          </h4>
                          {isSelected && (
                            <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center">
                              <div className="w-2 h-2 rounded-full bg-white"></div>
                            </div>
                          )}
                        </div>
                        <p className={`font-medium text-sm ${isSelected ? 'text-gray-800' : 'text-gray-600'} mb-1`}>
                          {option.subtitle}
                        </p>
                        <p className={`text-xs ${isSelected ? 'text-gray-700' : 'text-gray-500'}`}>
                          {option.description}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="pt-4 space-y-3">
            <Button
              onClick={handleStartBaseline}
              disabled={!selectedLevel}
              className="w-full font-semibold py-3 text-base transition-all duration-200 disabled:bg-gray-300 disabled:cursor-not-allowed"
              style={{ backgroundColor: selectedLevel ? '#F5C542' : '#d1d5db', color: selectedLevel ? '#000' : '#6b7280' }}
              data-testid="button-start-baseline"
            >
              Start Now
            </Button>
            
            <button
              onClick={handleClose}
              className="w-full text-gray-500 hover:text-gray-700 text-sm py-2 transition-colors duration-200"
              data-testid="button-maybe-later"
            >
              Skip for now
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}