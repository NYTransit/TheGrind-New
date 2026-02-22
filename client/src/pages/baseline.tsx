import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BookOpen, Calculator, Target, Rocket, Trophy, Lock, X, Zap, Star } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useBaselineCompletion } from "@/hooks/useBaselineCompletion";
import QuestionCard from "@/components/question/question-card";
import { fuzzyProgressManager } from "@/utils/fuzzyProgress";
import Confetti from "react-confetti";
import LevelPickerModal from "@/components/baseline/LevelPickerModal";

interface BaselineQuestion {
  question_id: string;
  stem: string;
  choices: {
    a: string;
    b: string;
    c: string;
    d: string;
  };
  calculator_allowed: boolean;
}

interface BaselinePassage {
  id: string;
  text: string;
  length_type: string;
}

export default function Baseline() {
  const [currentSection, setCurrentSection] = useState<"english" | "math" | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<BaselineQuestion | null>(null);
  const [currentPassage, setCurrentPassage] = useState<BaselinePassage | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<string>("");
  const [startTime, setStartTime] = useState<number>(0);
  const [englishComplete, setEnglishComplete] = useState(false);
  const [mathComplete, setMathComplete] = useState(false);
  const [englishScore, setEnglishScore] = useState<number | null>(null);
  const [mathScore, setMathScore] = useState<number | null>(null);
  const [showMissionBrief, setShowMissionBrief] = useState(false);
  const [missionType, setMissionType] = useState<"english" | "math" | null>(null);
  const [showLevelPicker, setShowLevelPicker] = useState(false);
  const [selectedStartLevel, setSelectedStartLevel] = useState<500 | 600 | 700 | null>(null);
  const [showUnlockAnimation, setShowUnlockAnimation] = useState(false);
  const [mathStarted, setMathStarted] = useState(() => 
    sessionStorage.getItem("mathStarted") === "true"
  );
  
  // Fuzzy progress bar state
  const [progressPercentage, setProgressPercentage] = useState(0);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [lastProgressIncrement, setLastProgressIncrement] = useState(0);
  const [answersCompleted, setAnswersCompleted] = useState(0);
  
  // Mission completion modal state
  const [showMissionComplete, setShowMissionComplete] = useState(false);
  const [completedMission, setCompletedMission] = useState<{
    section: "english" | "math";
    score: number;
  } | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { baselineStatus } = useBaselineCompletion();

  // Auto-save mutation (silent background saves) - moved up to avoid hoisting issues
  const autoSaveMutation = useMutation({
    mutationFn: async () => {
      if (!sessionId || !currentQuestion) return;
      
      const elapsedTime = Math.floor((Date.now() - startTime) / 1000);
      const response = await apiRequest("POST", "/api/baseline/save", {
        session_id: sessionId,
        current_question_id: currentQuestion.question_id,
        elapsed_time: elapsedTime
      });
      return response.json();
    },
    onSuccess: () => {
      // Silent success - no toast notification for auto-saves
      console.log("Auto-save completed successfully");
    },
    onError: (error: any) => {
      // Only log errors, don't show user notifications for auto-save failures
      console.error("Auto-save failed:", error);
    },
  });

  // Redirect completed users to home immediately (fallback in case BaselineGate doesn't catch it)
  useEffect(() => {
    if (baselineStatus === 'completed') {
      setLocation('/');
    }
  }, [baselineStatus, setLocation]);

  // Auto-save protection for browser refresh/close during active session
  useEffect(() => {
    if (!sessionId || !currentQuestion) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Trigger auto-save when user tries to leave
      autoSaveMutation.mutate();
      
      // Show browser confirmation dialog
      e.preventDefault();
      e.returnValue = 'Your baseline progress will be saved, but you will need to restart from the main page.';
      return 'Your baseline progress will be saved, but you will need to restart from the main page.';
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        // Auto-save when user switches tabs/minimizes
        autoSaveMutation.mutate();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [sessionId, currentQuestion, autoSaveMutation]);

  // Check progress on mount
  const { data: progress } = useQuery<any>({
    queryKey: ["/api/progress"],
  });

  useEffect(() => {
    // Check progress for completion status
    if (progress?.baselines) {
      const prevEnglishComplete = englishComplete;
      setEnglishComplete(progress.baselines.english?.completed || false);
      setMathComplete(progress.baselines.math?.completed || false);
      setEnglishScore(progress.baselines.english?.baselineScore || null);
      setMathScore(progress.baselines.math?.baselineScore || null);

      // Show unlock animation when Math completes for the first time
      const prevMathComplete = mathComplete;
      if (!prevMathComplete && progress.baselines.math?.completed) {
        setShowUnlockAnimation(true);
        setTimeout(() => setShowUnlockAnimation(false), 2000);
      }
    }
  }, [progress]);

  const startBaselineMutation = useMutation({
    mutationFn: async ({ section, startLevel }: { section: "english" | "math"; startLevel: 500 | 600 | 700 }) => {
      // Analytics: Track baseline level selected and start clicked
      try {
        await apiRequest("POST", "/api/analytics/track", {
          event: "baseline_level_selected",
          category: "learning",
          data: { section, level: startLevel, user_id: user?.id }
        });
        
        await apiRequest("POST", "/api/analytics/track", {
          event: "baseline_start_clicked", 
          category: "learning",
          data: { section, level: startLevel, user_id: user?.id }
        });
      } catch (error) {
        console.error('Failed to track baseline events:', error);
      }

      const response = await apiRequest("POST", "/api/baseline/start", {
        section,
        start_level: startLevel
      });
      const data = await response.json();

      return data;
    },
    onSuccess: (data) => {

      setSessionId(data.session_id);
      setCurrentQuestion(data.question);
      setCurrentPassage(data.passage || null);
      setSelectedChoice(""); // Clear any previous selection
      setStartTime(Date.now());
      
      // Initialize fuzzy progress - check if this is a resumed session
      let progressState;
      if (data.session_info?.is_resumed && data.session_info.questions_asked > 0) {
        // Resuming session - restore progress and answer count
        progressState = fuzzyProgressManager.initializeFromQuestionCount(data.session_info.questions_asked);
        setAnswersCompleted(data.session_info.questions_asked);
      } else {
        // New session - start fresh
        progressState = fuzzyProgressManager.resetProgress();
        const firstUpdate = fuzzyProgressManager.updateProgress(progressState);
        progressState = firstUpdate;
        setAnswersCompleted(0);
      }
      
      setProgressPercentage(progressState.currentPercentage);
      setQuestionNumber(progressState.questionNumber);
      setLastProgressIncrement(progressState.lastIncrement);
    },
    onError: (error: any) => {
      console.error("Error starting baseline:", error);
      toast({
        title: "Error Starting Baseline",
        description: error.message || "Failed to start baseline. Please try again.",
        variant: "destructive",
      });
      // Reset state on error
      setCurrentSection(null);
      setShowMissionBrief(false);
      setSelectedChoice(""); // Clear selection on error
      setProgressPercentage(0);
      setQuestionNumber(0);
      setLastProgressIncrement(0);
      setAnswersCompleted(0);
    },
  });


  const saveAndExitMutation = useMutation({
    mutationFn: async () => {
      if (!sessionId || !currentQuestion) return;
      
      const elapsedTime = Math.floor((Date.now() - startTime) / 1000);
      const response = await apiRequest("POST", "/api/baseline/save", {
        session_id: sessionId,
        current_question_id: currentQuestion.question_id,
        elapsed_time: elapsedTime
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Progress Saved",
        description: "Your baseline progress has been saved. You can resume later from the main page.",
      });
      
      // Reset question view and return to main page
      setCurrentSection(null);
      setCurrentQuestion(null);
      setCurrentPassage(null);
      setSessionId(null);
      setSelectedChoice("");
      setProgressPercentage(0);
      setQuestionNumber(0);
      setLastProgressIncrement(0);
      setAnswersCompleted(0);
    },
    onError: (error: any) => {
      toast({
        title: "Save Failed",
        description: error.message || "Failed to save progress. Please try again.",
        variant: "destructive",
      });
    },
  });

  const submitAnswerMutation = useMutation({
    mutationFn: async () => {
      if (!sessionId || !currentQuestion || !selectedChoice) return;
      
      const responseTime = Date.now() - startTime;
      const response = await apiRequest("POST", "/api/baseline/answer", {
        session_id: sessionId,
        question_id: currentQuestion.question_id,
        choice_id: selectedChoice,
        response_time_ms: responseTime
      });
      return response.json();
    },
    onSuccess: (data) => {
      // Increment answers completed counter
      setAnswersCompleted(prev => prev + 1);

      // Auto-save every 2 questions to prevent progress loss
      if ((answersCompleted + 1) % 2 === 0 && !data.session_complete) {
        autoSaveMutation.mutate();
      }
      
      if (data.session_complete) {
        // Rule 7: Special finish animation - jump to 100%
        setProgressPercentage(fuzzyProgressManager.completeProgress());
        
        if (currentSection === "math") {
          setMathComplete(true);
          setMathScore(data.baseline_score);
          
          // Show confetti effect and unlock animation
          setShowUnlockAnimation(true);
          setTimeout(() => setShowUnlockAnimation(false), 2000);
          
          // Set session flag for English unlock
          sessionStorage.setItem("mathStarted", "true");
          setMathStarted(true);
          
          // Show mission completion modal with confetti
          setCompletedMission({ section: "math", score: data.baseline_score });
          setShowMissionComplete(true);
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 5000);
        } else if (currentSection === "english") {
          setEnglishComplete(true);
          setEnglishScore(data.baseline_score);
          
          // Show mission completion modal with confetti
          setCompletedMission({ section: "english", score: data.baseline_score });
          setShowMissionComplete(true);
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 5000);
        }
        
        // Reset question view and progress
        setCurrentSection(null);
        setCurrentQuestion(null);
        setCurrentPassage(null);
        setSessionId(null);
        setSelectedChoice("");
        setProgressPercentage(0);
        setQuestionNumber(0);
        setLastProgressIncrement(0);
        setAnswersCompleted(0);
      } else if (data.next_question) {
        // Continue with next question and update fuzzy progress
        const currentState = {
          currentPercentage: progressPercentage,
          questionNumber: questionNumber,
          lastIncrement: lastProgressIncrement
        };
        
        const updatedProgress = fuzzyProgressManager.updateProgress(currentState);
        setProgressPercentage(updatedProgress.currentPercentage);
        setQuestionNumber(updatedProgress.questionNumber);
        setLastProgressIncrement(updatedProgress.lastIncrement);
        
        // Map the server response format to client format
        const nextQuestion = {
          question_id: data.next_question.question_id,
          stem: data.next_question.stem,
          choices: data.next_question.choices,
          calculator_allowed: data.next_question.calculator_allowed
        };
        
        setCurrentQuestion(nextQuestion);
        setCurrentPassage(data.passage || null);
        setSelectedChoice("");
        setStartTime(Date.now());
        

      } else {
        console.error("Unexpected response format - no next_question or session_complete:", data);
        toast({
          title: "Error",
          description: "Unable to load next question. Please try again.",
          variant: "destructive",
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit answer",
        variant: "destructive",
      });
    },
  });

  const handleStartMission = async (section: "english" | "math") => {
    setMissionType(section);
    
    // Analytics: Track modal impression
    try {
      await apiRequest("POST", "/api/analytics/track", {
        event: "baseline_modal_impression",
        category: "learning", 
        data: { subject: section, user_id: user?.id }
      });
    } catch (error) {
      console.error('Failed to track baseline_modal_impression:', error);
    }
    
    setShowLevelPicker(true);
  };

  const handleLevelSelected = (level: 500 | 600 | 700) => {
    if (missionType) {
      setSelectedStartLevel(level);
      setShowLevelPicker(false);
      setCurrentSection(missionType);
      
      // Set session flag when Math starts to unlock English
      if (missionType === "math") {
        sessionStorage.setItem("mathStarted", "true");
      }
      
      startBaselineMutation.mutate({ section: missionType, startLevel: level });
    }
  };

  const handleLevelPickerClose = async () => {
    // Analytics: Track modal dismissed
    if (missionType) {
      try {
        await apiRequest("POST", "/api/analytics/track", {
          event: "baseline_dismissed",
          category: "learning",
          data: { subject: missionType, user_id: user?.id }
        });
      } catch (error) {
        console.error('Failed to track baseline_dismissed:', error);
      }
    }
    
    setShowLevelPicker(false);
    setMissionType(null);
    setSelectedStartLevel(null);
  };

  const handleChoiceSelect = (choice: string) => {
    setSelectedChoice(choice);
  };

  const handleSubmitAnswer = () => {
    if (selectedChoice) {
      submitAnswerMutation.mutate();
    }
  };

  const handleMissionCompleteClose = () => {
    setShowMissionComplete(false);
    setCompletedMission(null);
    setShowConfetti(false);
  };

  const handleStartNextMission = () => {
    handleMissionCompleteClose();
    if (completedMission?.section === "math") {
      handleStartMission("english");
    } else {
      // Navigate to dashboard for daily practice
      setLocation("/");
    }
  };



  // If currently taking a baseline, show question interface
  if (currentQuestion && currentSection) {
    // Ensure currentQuestion has the expected structure
    if (!currentQuestion.choices || !currentQuestion.question_id || !currentQuestion.stem) {
      console.error("Invalid question structure:", currentQuestion);
      return (
        <div className="min-h-screen bg-gradient-to-br from-blue-900 to-indigo-900 text-white flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">Question Loading Error</h2>
            <p className="mb-4">There was an issue loading the question. Please try again.</p>
            <Button onClick={() => setCurrentSection(null)} className="bg-white text-black">
              Return to Main Page
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div>
        <QuestionCard
          item={{
            id: currentQuestion.question_id,
            stemHtml: currentQuestion.stem,
            choiceA: currentQuestion.choices?.a || "",
            choiceB: currentQuestion.choices?.b || "",
            choiceC: currentQuestion.choices?.c || "",
            choiceD: currentQuestion.choices?.d || "",
            expectedSeconds: 120,
            calculatorAllowed: currentQuestion.calculator_allowed || false
          }}
          passage={currentPassage || undefined}
          track={currentSection}
          level={500}
          questionNumber={questionNumber}
          totalQuestions={12}
          progressPercentage={progressPercentage}
          onSubmit={(choice: string, seconds: number) => {
            setSelectedChoice(choice);
            setTimeout(() => {
              submitAnswerMutation.mutate();
            }, 100);
          }}
          onSaveAndExit={() => {
            saveAndExitMutation.mutate();
          }}
          isSubmitted={submitAnswerMutation.isPending}
          showExplanations={false}
        />
      </div>
    );
  }

  // Main hero page
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-900 text-white relative overflow-hidden pb-24">
      {/* Clean background - removed flashing elements */}

      <div className="relative z-10 container mx-auto px-4 py-2 xl:py-4">
        {/* Navigation Button - Top Right Corner */}
        <div className="absolute top-4 right-4 z-20">
          <Button
            onClick={() => {
              console.log('Skip for Now clicked - setting session storage and navigating');
              // Allow temporary access but remind on next login
              sessionStorage.setItem('baseline_skipped_this_session', 'true');
              console.log('Session storage set:', sessionStorage.getItem('baseline_skipped_this_session'));
              setLocation("/");
            }}
            className="bg-white/20 border-2 border-white/40 text-white hover:bg-white/30 hover:border-white/60 transition-all duration-200 backdrop-blur-sm font-medium px-4 py-2"
            data-testid="button-skip-baseline"
          >
            Skip for Now
          </Button>
        </div>

        {/* Progress Bar - Simplified */}
        <div className="text-center mb-6">
          <div className="flex justify-center items-center space-x-6 max-w-lg mx-auto">
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-yellow-400 text-black flex items-center justify-center font-bold text-sm mb-1">
                1
              </div>
              <span className="text-yellow-300 text-sm">Starting Point</span>
            </div>
            <div className="flex-1 h-0.5 bg-gray-600"></div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold text-sm mb-1">
                2
              </div>
              <span className="text-orange-400 text-sm">Your Plan</span>
            </div>
            <div className="flex-1 h-0.5 bg-gray-600"></div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-gray-600 text-gray-300 flex items-center justify-center font-bold text-sm mb-1">
                3
              </div>
              <span className="text-gray-400 text-sm">Daily Wins</span>
            </div>
          </div>
        </div>

        {/* Header - Clean and Direct */}
        <div className="text-center mb-6">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 leading-tight" style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.5)' }}>
            🔑 Step 1: Your Starting Point
          </h1>
          <p className="text-lg text-gray-200 max-w-md mx-auto">
            Take the baseline - It's quick, sets your level, and builds your plan
          </p>
        </div>



        {/* Mission Cards - Compact height */}
        <div className="flex flex-col lg:flex-row gap-6 xl:gap-8 max-w-4xl mx-auto mb-4 xl:mb-6">
          {/* Math Mission Card - Now First */}
          <Card className={`flex-1 relative overflow-hidden transition-all duration-300 ${
            mathComplete ? 'bg-green-100 border-green-300' : 'bg-white hover:scale-105 hover:shadow-xl'
          }`}>
            {mathComplete && (
              <div className="absolute top-4 right-4 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                <Zap className="w-4 h-4 text-white" />
              </div>
            )}
            <CardContent className="p-6 xl:p-8 text-center h-80 xl:h-88 short:h-72 flex flex-col justify-between">
              <div>
                <div className="flex justify-center mb-3">
                  <Calculator className="w-12 h-12 xl:w-14 xl:h-14 text-purple-600" />
                </div>
                <h3 className="text-xl xl:text-2xl font-bold text-purple-600 mb-3">
                  Math — Problem Solving
                </h3>
                <p className="text-gray-600 text-sm xl:text-base leading-relaxed mb-4">
                  Numbers, patterns, and brain-benders. Let's start here.
                </p>
              </div>
              <div>
                {mathComplete ? (
                  <div className="space-y-2">
                    <div className="text-green-600 font-bold text-lg">✓ Mission Complete!</div>
                    <div className="text-sm text-gray-600">Baseline Score: {mathScore}</div>
                  </div>
                ) : (
                  <Button
                    onClick={() => handleStartMission("math")}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 xl:py-4 text-base xl:text-lg transition-all duration-300 hover:scale-105 h-12 xl:h-auto"
                    data-testid="button-start-math-mission"
                  >
                    Start the Grind →
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* English Mission Card - Now Second */}
          <Card className={`flex-1 relative overflow-hidden transition-all duration-300 ${
            englishComplete 
              ? 'bg-green-100 border-green-300' 
              : (mathComplete || mathStarted)
                ? 'bg-white hover:scale-105 hover:shadow-xl' 
                : 'bg-white'
          }`}>
            {englishComplete && (
              <div className="absolute top-4 right-4 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                <Zap className="w-4 h-4 text-white" />
              </div>
            )}
            {!mathComplete && !mathStarted && (
              <div className="absolute top-3 right-3 px-2 py-1 bg-gray-400 text-white text-xs rounded-full flex items-center">
                <Lock className="w-3 h-3 mr-1" />
                Locked
              </div>
            )}
            {showUnlockAnimation && (
              <div className="absolute inset-0 bg-yellow-400 opacity-20 animate-ping"></div>
            )}
            <CardContent className="p-6 xl:p-8 text-center h-80 xl:h-88 short:h-72 flex flex-col justify-between">
              <div>
                <div className="flex justify-center mb-3">
                  <BookOpen className={`w-12 h-12 xl:w-14 xl:h-14 ${(mathComplete || mathStarted) ? 'text-blue-600' : 'text-gray-400'}`} />
                </div>
                <h3 className={`text-xl xl:text-2xl font-bold mb-3 ${
                  (mathComplete || mathStarted) ? 'text-blue-600' : 'text-gray-500'
                }`} style={{ opacity: (mathComplete || mathStarted) ? 1 : 0.8 }}>
                  English — Reading & Writing
                </h3>
                <div className={`text-sm xl:text-base leading-relaxed mb-4 ${
                  (mathComplete || mathStarted) ? 'text-gray-600' : 'text-gray-500'
                }`} style={{ opacity: (mathComplete || mathStarted) ? 1 : 0.8 }}>
                  <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white font-bold py-2 px-4 rounded-lg inline-block shadow-lg">
                    🔒 Opens after Math
                  </div>
                </div>
              </div>
              <div>
                {englishComplete ? (
                  <div className="space-y-2">
                    <div className="text-green-600 font-bold text-lg">✓ Mission Complete!</div>
                    <div className="text-sm text-gray-600">Baseline Score: {englishScore}</div>
                  </div>
                ) : (mathComplete || mathStarted) ? (
                  <Button
                    onClick={() => handleStartMission("english")}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 xl:py-4 text-base xl:text-lg transition-all duration-300 hover:scale-105 h-12 xl:h-auto"
                    data-testid="button-start-english-mission"
                  >
                    Begin My Second Mission
                  </Button>
                ) : (
                  <Button
                    disabled
                    className="w-full bg-gray-400 text-gray-200 font-bold py-3 xl:py-4 text-base xl:text-lg cursor-not-allowed h-12 xl:h-auto"
                    data-testid="button-english-locked"
                    title="Unlocks after you start Math"
                  >
                    <Lock className="w-4 h-4 mr-2" />
                    Locked
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

      </div>


      {/* Mission Completion Celebration Modal */}
      <Dialog open={showMissionComplete} onOpenChange={setShowMissionComplete}>
        <DialogContent className="max-w-lg mx-auto bg-gradient-to-br from-blue-600 to-purple-700 text-white border-none">
          <div className="text-center p-8">
            {/* Achievement Icon */}
            <div className="mb-6">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-yellow-400 rounded-full mb-4">
                <Trophy className="w-10 h-10 text-blue-900" />
              </div>
              <div className="flex justify-center items-center space-x-2 mb-2">
                <Star className="w-6 h-6 text-yellow-300 fill-current" />
                <h2 className="text-3xl font-bold">
                  Mission {completedMission?.section === "math" ? "1" : "2"} Complete!
                </h2>
                <Star className="w-6 h-6 text-yellow-300 fill-current" />
              </div>
            </div>

            {/* Score Display */}
            <div className="mb-6">
              <div className="text-sm opacity-90 mb-2">
                Baseline
              </div>
              <div className="text-5xl font-bold text-yellow-300 mb-2">
                {completedMission?.score}
              </div>
              <div className="text-lg opacity-90">
                {completedMission?.section === "math" 
                  ? "Great start — you've unlocked your English Mission!" 
                  : "Outstanding! You're ready for daily practice!"
                }
              </div>
            </div>

            {/* Progress Indicator */}
            <div className="mb-8">
              <div className="text-sm opacity-80 mb-2">Baseline Progress</div>
              <div className="w-full bg-white bg-opacity-20 rounded-full h-2">
                <div 
                  className="bg-yellow-400 h-2 rounded-full transition-all duration-500"
                  style={{ 
                    width: completedMission?.section === "math" ? "50%" : "100%" 
                  }}
                ></div>
              </div>
              <div className="text-xs opacity-80 mt-1">
                {completedMission?.section === "math" ? "1 of 2" : "2 of 2"} baselines complete
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              {completedMission?.section === "math" ? (
                <>
                  <Button
                    onClick={handleStartNextMission}
                    className="w-full bg-yellow-400 hover:bg-yellow-500 text-blue-900 font-bold py-4 text-lg transition-all duration-300 hover:scale-105"
                    data-testid="button-start-next-mission"
                  >
                    On to English
                    <Rocket className="w-5 h-5 ml-2" />
                  </Button>
                  <Button
                    onClick={() => {
                      // Commit math score and go to dashboard
                      setLocation("/");
                    }}
                    variant="outline"
                    className="w-full bg-transparent border-white text-white hover:bg-white hover:text-blue-900 font-bold py-4 text-lg transition-all duration-300"
                    data-testid="button-save-and-stop"
                  >
                    Save and Stop Here
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    onClick={() => setLocation("/")}
                    className="w-full bg-yellow-400 hover:bg-yellow-500 text-blue-900 font-bold py-4 text-lg transition-all duration-300 hover:scale-105"
                    data-testid="button-continue-to-practice"
                  >
                    Continue to Practice
                    <Rocket className="w-5 h-5 ml-2" />
                  </Button>
                  <Button
                    onClick={() => setLocation("/")}
                    variant="outline"
                    className="w-full bg-transparent border-white text-white hover:bg-white hover:text-blue-900 font-bold py-4 text-lg transition-all duration-300"
                    data-testid="button-go-home"
                  >
                    Go Home
                  </Button>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Level Picker Modal */}
      {missionType && (
        <LevelPickerModal
          isOpen={showLevelPicker}
          onClose={handleLevelPickerClose}
          subject={missionType}
          onLevelSelected={handleLevelSelected}
        />
      )}

      {/* Confetti Animation */}
      {showConfetti && (
        <Confetti
          width={typeof window !== 'undefined' ? window.innerWidth : 1200}
          height={typeof window !== 'undefined' ? window.innerHeight : 800}
          recycle={false}
          numberOfPieces={200}
          colors={['#FFD700', '#FFA500', '#FF6347', '#9370DB', '#20B2AA']}
        />
      )}

      {/* Completion redirect */}
      {englishComplete && mathComplete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="max-w-md mx-4 text-center">
            <CardContent className="p-8">
              <h2 className="text-2xl font-bold text-green-600 mb-4">🎉 Both Missions Complete!</h2>
              <p className="text-gray-600 mb-6">
                You're ready to start your personalized practice journey.
              </p>
              <Button
                onClick={() => setLocation("/")}
                className="w-full bg-green-600 hover:bg-green-700 text-white"
                data-testid="button-continue-to-practice"
              >
                Continue to Daily Practice
              </Button>
              <div className="mt-4 text-sm text-gray-500">
                <button
                  onClick={async () => {
                    try {
                      await apiRequest("POST", "/api/auth/signin", { email: user?.email });
                      toast({
                        title: "Magic link sent!",
                        description: "Check your email for a sign-in link to access your account on another device.",
                      });
                    } catch (error) {
                      console.error('Failed to send magic link:', error);
                    }
                  }}
                  className="text-blue-600 hover:text-blue-800 underline"
                >
                  Need to use another device? Email me a sign-in link
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}