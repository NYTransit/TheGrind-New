import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Zap, 
  Clock,
  Target,
  Trophy, 
  ArrowRight,
  CheckCircle2,
  XCircle,
  BookOpen,
  Play,
  Star,
  TrendingUp,
  Brain,
  Timer,
  Award
} from "lucide-react";
import QuestionCard from "@/components/question/question-card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useState, useEffect } from "react";
import type { DailyDropInfo, DailyDropItem, SubmitResponse } from "@/types/api";
import { useAuth } from "@/hooks/useAuth";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Confetti from 'react-confetti';
// Baseline restrictions removed - allowing all users access to daily drop

type DailyDropState = 'ready' | 'countdown' | 'questions' | 'complete';

export default function DailyDrop() {
  const [state, setState] = useState<DailyDropState>('ready');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [countdown, setCountdown] = useState(3);
  const [answers, setAnswers] = useState<Array<{ correct: boolean; choice: string; xp: number; questionData?: any }>>([]);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showExplanationModal, setShowExplanationModal] = useState(false);
  const [selectedQuestionExplanation, setSelectedQuestionExplanation] = useState<any>(null);
  
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  // Baseline restrictions removed - all users can access daily drop

  const { data: todaysDrop, isLoading } = useQuery<DailyDropInfo>({
    queryKey: ["/api/daily/today"],
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    refetchOnWindowFocus: false, // Prevent refetch on window focus during session
  });

  const { data: currentQuestion, isLoading: isQuestionLoading } = useQuery<DailyDropItem>({
    queryKey: ["/api/daily/question", todaysDrop?.dropId, currentQuestionIndex],
    enabled: !!todaysDrop?.dropId && state === 'questions',
    staleTime: 10 * 60 * 1000, // Keep questions fresh for 10 minutes
    refetchOnWindowFocus: false, // Prevent unnecessary refetches during session
    refetchOnMount: false, // Prevent refetch on component mount
    retry: 1, // Reduce retry attempts for faster loading
  });

  const { data: userProgress } = useQuery({
    queryKey: ["/api/progress"],
    enabled: !!user,
    staleTime: 0, // Always fetch fresh progress data - levels and scores are dynamic
    refetchOnWindowFocus: false, // Prevent flash during question flow
    refetchOnMount: state === 'complete', // Refetch when showing completion screen
  });

  const submitMutation = useMutation({
    mutationFn: async ({ dropId, itemId, choice, seconds, userChoice }: {
      dropId: string;
      itemId: string;
      choice: string;
      seconds: number;
      userChoice: string;
    }) => {
      const response = await apiRequest("POST", "/api/daily/submit", {
        dropId,
        itemId,
        choice,
        seconds,
      });
      const result = await response.json() as SubmitResponse;
      return { ...result, userChoice }; // Add user choice to result
    },
    onSuccess: async (data) => {
      // Store the answer result with question data for explanations
      setAnswers(prev => [...prev, {
        correct: data.correct,
        choice: data.timingBucket,
        xp: data.xpEarned + data.speedBonus,
        questionData: {
          questionNumber: currentQuestionIndex + 1,
          userChoice: data.userChoice,
          correctChoice: data.correctChoice,
          explanation: data.explanation,
          question: currentQuestion?.item
        }
      }]);

      // Move to next question or completion
      if (data.isComplete || currentQuestionIndex >= (todaysDrop?.itemsTotal || 0) - 1) {
        setState('complete');
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 5000);
        
        // Call the finish endpoint to update streak and mark drop as completed
        if (todaysDrop?.dropId) {
          try {
            await apiRequest("POST", "/api/daily/finish", { dropId: todaysDrop.dropId });
            
            // Force immediate refetch of progress data to get updated streak
            await queryClient.invalidateQueries({ queryKey: ["/api/progress"] });
            await queryClient.refetchQueries({ queryKey: ["/api/progress"] });
          } catch (error) {
            console.error("Failed to finish daily drop:", error);
          }
        }
        
        // Only invalidate queries on completion to update final progress
        queryClient.invalidateQueries({ queryKey: ["/api/daily/today"] });
      } else {
        // Prefetch next question to prevent loading flash
        const nextIndex = currentQuestionIndex + 1;
        queryClient.prefetchQuery({
          queryKey: ["/api/daily/question", todaysDrop?.dropId, nextIndex],
          staleTime: 10 * 60 * 1000,
        });
        
        // Small delay to ensure smooth transition
        setTimeout(() => {
          setCurrentQuestionIndex(nextIndex);
        }, 50);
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

  // Countdown effect
  useEffect(() => {
    if (state === 'countdown' && countdown > 0) {
      const timer = setTimeout(() => {
        if (countdown === 1) {
          setState('questions');
          setCurrentQuestionIndex(0);
          // Prefetch first few questions when starting
          if (todaysDrop?.dropId) {
            for (let i = 0; i < Math.min(3, todaysDrop.itemsTotal); i++) {
              queryClient.prefetchQuery({
                queryKey: ["/api/daily/question", todaysDrop.dropId, i],
                staleTime: 10 * 60 * 1000,
              });
            }
          }
        } else {
          setCountdown(prev => prev - 1);
        }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [state, countdown, todaysDrop?.dropId, todaysDrop?.itemsTotal, queryClient]);

  const handleStartDrop = () => {
    setState('countdown');
    setCountdown(3);
  };

  const handleSubmitAnswer = (choice: string, seconds: number, pauseSeconds: number) => {
    if (!currentQuestion?.item || !todaysDrop?.dropId) return;
    
    // Store the user's choice for later explanation
    const userChoice = choice;
    
    submitMutation.mutate({
      dropId: todaysDrop.dropId,
      itemId: currentQuestion.item.id,
      choice,
      seconds,
      userChoice,
    });
  };

  const handleSaveAndExit = () => {
    // Navigate back to home page, preserving the user's progress
    setLocation("/");
  };

  const calculateTotalXP = () => {
    return answers.reduce((total, answer) => total + answer.xp, 0);
  };

  const calculateAccuracy = () => {
    if (answers.length === 0) return 0;
    const correct = answers.filter(answer => answer.correct).length;
    return Math.round((correct / answers.length) * 100);
  };

  const calculateSpeedPerformance = () => {
    const fastAnswers = answers.filter(answer => answer.choice === 'fast').length;
    const totalAnswers = answers.length;
    if (totalAnswers === 0) return 'No data';
    const fastPercentage = (fastAnswers / totalAnswers) * 100;
    if (fastPercentage >= 75) return 'Lightning';
    if (fastPercentage >= 50) return 'Fast';
    if (fastPercentage >= 25) return 'Steady';
    return 'Careful';
  };

  const getStreakMessage = (streak: number) => {
    if (streak === 0) return "Start fresh tomorrow!";
    if (streak === 1) return "First day done!";
    if (streak < 7) return `${streak} days strong!`;
    if (streak < 30) return `${streak} days - amazing!`;
    return `${streak} days - unstoppable!`;
  };

  const getTopicInsights = () => {
    const correct = answers.filter(answer => answer.correct);
    const incorrect = answers.filter(answer => !answer.correct);
    
    return {
      strengths: correct.length > 0 ? [`You nailed ${correct.length} questions - keep building on that momentum!`] : [],
      growthAreas: incorrect.length > 0 ? [`Work on the ${incorrect.length} missed topics to level up faster`] : []
    };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!todaysDrop) {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-6">
        <div className="max-w-2xl mx-auto">
          <Card className="bg-slate-800/50 border-slate-700">
            <CardContent className="p-8 text-center">
              <Zap className="h-16 w-16 text-blue-400 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-white mb-4">
                Generating Today's Drop
              </h2>
              <p className="text-slate-400 mb-6">
                Preparing your personalized practice questions...
              </p>
              <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Countdown overlay
  if (state === 'countdown') {
    return (
      <div className="fixed inset-0 bg-slate-900 z-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-white text-lg mb-8 animate-pulse">
            Get Ready to Lock In
          </div>
          <div className="text-8xl font-bold text-blue-400 animate-bounce">
            {countdown === 0 ? 'DROP!' : countdown}
          </div>
        </div>
      </div>
    );
  }

  // Question flow - show loading state while question is loading to prevent flash
  if (state === 'questions') {
    if (isQuestionLoading || !currentQuestion?.item) {
      return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      );
    }
    const questionItem = {
      id: currentQuestion.item.id,
      stemHtml: currentQuestion.item.stemHtml,
      stemTex: currentQuestion.item.stemTex,
      choiceA: currentQuestion.item.choiceA,
      choiceB: currentQuestion.item.choiceB,
      choiceC: currentQuestion.item.choiceC,
      choiceD: currentQuestion.item.choiceD,
      expectedSeconds: currentQuestion.item.expectedSeconds || 90,
      calculatorAllowed: currentQuestion.item.calculatorAllowed || false
    };

    return (
      <QuestionCard
        key={`${todaysDrop.dropId}-${currentQuestionIndex}`} // Force re-render with unique key
        item={questionItem}
        passage={currentQuestion.item.passageHtml ? { 
          id: '', 
          text: currentQuestion.item.passageHtml, 
          length_type: 'medium' 
        } : undefined}
        track={currentQuestion.item.section as "english" | "math"}
        level={currentQuestion.item.levelTag}
        questionNumber={currentQuestionIndex + 1}
        totalQuestions={todaysDrop.itemsTotal}
        onSubmit={handleSubmitAnswer}
        onPause={() => {
          // Optional: Handle pause functionality
        }}
        onSaveAndExit={handleSaveAndExit}
        // isSubmitting prop not available in QuestionCard
      />
    );
  }

  // Completion screen
  if (state === 'complete') {
    const accuracy = calculateAccuracy();
    const totalXP = calculateTotalXP();
    const currentStreak = (userProgress as any)?.streak || 0;
    const speedPerformance = calculateSpeedPerformance();
    const insights = getTopicInsights();
    const streakMessage = getStreakMessage(currentStreak);
    const currentLevel = (userProgress as any)?.levels?.english?.level || 1;
    const currentXP = (userProgress as any)?.levels?.english?.xp || 0;
    const xpToNextLevel = 100 - (currentXP % 100); // Assuming 100 XP per level

    return (
      <div className="min-h-screen bg-slate-900 text-white p-6">
        {showConfetti && (
          <Confetti
            width={window.innerWidth}
            height={window.innerHeight}
            recycle={false}
          />
        )}
        
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Celebration Header */}
          <div className="text-center mb-8">
            <Trophy className="h-16 w-16 text-yellow-400 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-white mb-2">Daily Drop Complete!</h1>
            <p className="text-slate-400">Crushing your SAT prep one drop at a time</p>
          </div>

          {/* Performance Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Accuracy Circle */}
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-6 text-center">
                <div className="relative inline-flex items-center justify-center w-32 h-32 mb-4">
                  <svg className="w-32 h-32 transform -rotate-90">
                    <circle
                      cx="64"
                      cy="64"
                      r="56"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      className="text-slate-700"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r="56"
                      stroke="currentColor"
                      strokeWidth="8"
                      fill="none"
                      strokeDasharray={`${2 * Math.PI * 56}`}
                      strokeDashoffset={`${2 * Math.PI * 56 * (1 - accuracy / 100)}`}
                      className="text-blue-400 transition-all duration-1000 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center flex-col">
                    <div className="text-3xl font-bold text-blue-400">{accuracy}%</div>
                    <div className="text-sm text-slate-400">Accuracy</div>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-2 text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-green-400" />
                  <span>{answers.filter(a => a.correct).length} correct out of {answers.length}</span>
                </div>
              </CardContent>
            </Card>

            {/* Speed & XP Overview */}
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-6 space-y-4">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Timer className="h-5 w-5 text-orange-400" />
                    <span className="text-slate-300">Speed: {speedPerformance}</span>
                  </div>
                  <div className="flex items-center justify-center gap-2 mb-4">
                    <Star className="h-5 w-5 text-green-400" />
                    <span className="text-2xl font-bold text-green-400">+{totalXP} XP</span>
                  </div>
                  <div className="text-sm text-slate-400">
                    {xpToNextLevel} XP to Level {currentLevel + 1}
                  </div>
                </div>
                
                <div className="text-center">
                  <div className="flex items-center justify-center gap-2">
                    <Zap className="h-5 w-5 text-yellow-400" />
                    <span className="text-yellow-400 font-medium">{streakMessage}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Insights & Feedback */}
          <Card className="bg-slate-800/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Brain className="h-5 w-5 text-purple-400" />
                Your Learning Insights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {insights.strengths.length > 0 && (
                <div className="flex items-start gap-3 p-3 bg-green-900/20 border border-green-700/50 rounded-lg">
                  <Award className="h-5 w-5 text-green-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-green-400 font-medium mb-1">Strength Spotted!</div>
                    <div className="text-slate-300 text-sm">{insights.strengths[0]}</div>
                  </div>
                </div>
              )}
              
              {insights.growthAreas.length > 0 && (
                <div className="flex items-start gap-3 p-3 bg-blue-900/20 border border-blue-700/50 rounded-lg">
                  <TrendingUp className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="text-blue-400 font-medium mb-1">Growth Opportunity</div>
                    <div className="text-slate-300 text-sm">{insights.growthAreas[0]}</div>
                  </div>
                </div>
              )}

              {/* Quick Question Breakdown */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                {answers.map((answer, index) => (
                  <button
                    key={index}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-700/50 hover:bg-slate-700 transition-colors text-left"
                    onClick={() => {
                      if (answer.questionData) {
                        setSelectedQuestionExplanation(answer.questionData);
                        setShowExplanationModal(true);
                      }
                    }}
                    data-testid={`question-result-${index + 1}`}
                  >
                    <span className="flex items-center gap-2 text-sm">
                      {answer.correct ? (
                        <CheckCircle2 className="h-4 w-4 text-green-400" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-400" />
                      )}
                      <span className="text-slate-300">Q{index + 1}</span>
                      <span className="text-xs text-slate-500">({answer.choice})</span>
                    </span>
                    <span className="text-xs text-green-400">+{answer.xp}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="space-y-3">
            {answers.some(a => !a.correct) && (
              <Button
                onClick={() => setLocation("/review-mistakes")}
                className="w-full bg-red-600 hover:bg-red-700"
                data-testid="button-review-mistakes"
              >
                <BookOpen className="h-4 w-4 mr-2" />
                Review Your Mistakes ({answers.filter(a => !a.correct).length} questions)
              </Button>
            )}
            
            <Button
              onClick={() => setLocation("/practice")}
              variant="outline"
              className="w-full border-slate-600 text-slate-300 hover:bg-slate-700"
              data-testid="button-practice-weak-areas"
            >
              <Target className="h-4 w-4 mr-2" />
              Practice Weak Areas
            </Button>

            <Button
              onClick={() => setLocation("/home")}
              className="w-full bg-blue-600 hover:bg-blue-700"
              data-testid="button-continue-home"
            >
              Continue to Dashboard
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </div>

          {/* Tomorrow Motivation */}
          <div className="text-center py-4">
            <p className="text-slate-400 text-sm">
              Keep your momentum going tomorrow — you're building something amazing! 🚀
            </p>
          </div>
        </div>

        {/* Explanation Modal */}
        <Dialog open={showExplanationModal} onOpenChange={setShowExplanationModal}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto bg-slate-800 border-slate-700">
            <DialogHeader>
              <DialogTitle className="text-white flex items-center gap-2">
                <span>Question {selectedQuestionExplanation?.questionNumber}</span>
                {selectedQuestionExplanation?.userChoice === selectedQuestionExplanation?.correctChoice ? (
                  <CheckCircle2 className="h-5 w-5 text-green-400" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-400" />
                )}
              </DialogTitle>
            </DialogHeader>
            
            {selectedQuestionExplanation && (
              <div className="space-y-4">
                {/* Question Stem */}
                <div className="p-4 bg-slate-700/50 rounded-lg">
                  <div 
                    className="text-slate-200" 
                    dangerouslySetInnerHTML={{ 
                      __html: selectedQuestionExplanation.question?.stemHtml || 'Question text not available' 
                    }} 
                  />
                </div>

                {/* Answer Choices */}
                <div className="space-y-2">
                  <div className="text-sm font-medium text-slate-300">Answer Choices:</div>
                  {['A', 'B', 'C', 'D'].map((choice) => {
                    const isUserChoice = selectedQuestionExplanation.userChoice === choice;
                    const isCorrect = selectedQuestionExplanation.correctChoice === choice;
                    
                    return (
                      <div 
                        key={choice}
                        className={`p-3 rounded-lg border ${
                          isCorrect 
                            ? 'border-green-500 bg-green-900/20' 
                            : isUserChoice 
                              ? 'border-red-500 bg-red-900/20' 
                              : 'border-slate-600 bg-slate-700/30'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="font-bold text-slate-300">{choice}.</span>
                          <div className="flex-1 flex items-center justify-between">
                            <span className="text-slate-200">
                              {selectedQuestionExplanation.question?.[`choice${choice}`] || 'Choice text not available'}
                            </span>
                            <div className="flex items-center gap-1 ml-2">
                              {isCorrect && <CheckCircle2 className="h-4 w-4 text-green-400" />}
                              {isUserChoice && !isCorrect && <XCircle className="h-4 w-4 text-red-400" />}
                              {isUserChoice && <span className="text-xs text-slate-400">Your choice</span>}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Result Summary */}
                <div className={`p-4 rounded-lg ${
                  selectedQuestionExplanation.userChoice === selectedQuestionExplanation.correctChoice
                    ? 'bg-green-900/20 border border-green-700'
                    : 'bg-red-900/20 border border-red-700'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    {selectedQuestionExplanation.userChoice === selectedQuestionExplanation.correctChoice ? (
                      <>
                        <CheckCircle2 className="h-5 w-5 text-green-400" />
                        <span className="text-green-400 font-medium">Correct!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-5 w-5 text-red-400" />
                        <span className="text-red-400 font-medium">Incorrect</span>
                      </>
                    )}
                  </div>
                  <div className="text-slate-300 text-sm">
                    {selectedQuestionExplanation.userChoice === selectedQuestionExplanation.correctChoice
                      ? `You chose ${selectedQuestionExplanation.userChoice}, which is correct!`
                      : `You chose ${selectedQuestionExplanation.userChoice}, but the correct answer is ${selectedQuestionExplanation.correctChoice}.`
                    }
                  </div>
                </div>

                {/* Explanation */}
                {selectedQuestionExplanation.explanation && (
                  <div className="p-4 bg-blue-900/20 border border-blue-700 rounded-lg">
                    <div className="text-blue-400 font-medium mb-2">Explanation:</div>
                    <div 
                      className="text-slate-200 text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ 
                        __html: selectedQuestionExplanation.explanation
                          // Clean up escaped characters and LaTeX notation
                          .replace(/\\?\\\(/g, '(')  // Remove \( or \\(
                          .replace(/\\?\\\)/g, ')')  // Remove \) or \\)
                          .replace(/\\\$/g, '$')     // Remove \$
                          .replace(/\\\{/g, '{')     // Remove \{
                          .replace(/\\\}/g, '}')     // Remove \}
                          .replace(/\\\[/g, '[')     // Remove \[
                          .replace(/\\\]/g, ']')     // Remove \]
                          .replace(/\\\^/g, '^')     // Remove \^
                          .replace(/\\\*/g, '*')     // Remove \*
                      }} 
                    />
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Ready state - main landing
  const estimatedMinutes = Math.ceil((todaysDrop.itemsTotal * 90) / 60); // ~90 seconds per question
  const progressPercentage = (todaysDrop.itemsDone / todaysDrop.itemsTotal) * 100;

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2" data-testid="text-daily-drop-header">
            Your Daily Drop is Ready
          </h1>
          <div className="flex items-center justify-center gap-2 text-slate-400">
            <Clock className="h-4 w-4" />
            <span data-testid="text-question-count">
              {todaysDrop.itemsTotal} questions — about {estimatedMinutes} minutes
            </span>
          </div>
        </div>

        {/* Streak and XP Tracker */}
        <Card className="bg-slate-800/50 border-slate-700">
          <CardContent className="p-6">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-400" />
                <span className="text-white font-medium">Current Streak</span>
              </div>
              <Badge className="bg-yellow-500/20 text-yellow-400">
                {(userProgress as any)?.streak || 0} days
              </Badge>
            </div>
            
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-blue-400" />
                <span className="text-white font-medium">Level Progress</span>
              </div>
              <div className="text-right">
                <div className="text-blue-400 font-bold">
                  Level {(userProgress as any)?.levels?.english?.level || 1}
                </div>
                <div className="text-slate-400 text-sm">
                  {(userProgress as any)?.levels?.english?.xp || 0} XP
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Progress Card */}
        {todaysDrop.itemsDone > 0 && (
          <Card className="bg-blue-900/20 border-blue-700">
            <CardContent className="p-6">
              <div className="flex justify-between items-center mb-3">
                <span className="text-white font-medium">Today's Progress</span>
                <span className="text-blue-400 font-bold">
                  {todaysDrop.itemsDone}/{todaysDrop.itemsTotal}
                </span>
              </div>
              <Progress value={progressPercentage} className="mb-2" />
              <div className="text-sm text-slate-400">
                {Math.round(progressPercentage)}% complete
              </div>
            </CardContent>
          </Card>
        )}

        {/* Question Mix Breakdown */}
        {todaysDrop.mixBreakdown && (
          <Card className="bg-slate-800/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white text-lg">Today's Focus</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {todaysDrop.mixBreakdown.growthAreas > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-300">Growth Areas</span>
                  <Badge variant="outline" className="border-red-500/50 text-red-400">
                    {todaysDrop.mixBreakdown.growthAreas} {todaysDrop.mixBreakdown.growthAreas === 1 ? 'question' : 'questions'}
                  </Badge>
                </div>
              )}
              {todaysDrop.mixBreakdown.currentLevel > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-300">Current Level</span>
                  <Badge variant="outline" className="border-blue-500/50 text-blue-400">
                    {todaysDrop.mixBreakdown.currentLevel} {todaysDrop.mixBreakdown.currentLevel === 1 ? 'question' : 'questions'}
                  </Badge>
                </div>
              )}
              {todaysDrop.mixBreakdown.levelMinus1 > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-300">Confidence Building</span>
                  <Badge variant="outline" className="border-green-500/50 text-green-400">
                    {todaysDrop.mixBreakdown.levelMinus1} {todaysDrop.mixBreakdown.levelMinus1 === 1 ? 'question' : 'questions'}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Start Button */}
        <Button
          onClick={handleStartDrop}
          disabled={todaysDrop.completed}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 text-lg"
          data-testid="button-start-drop"
        >
          <Play className="h-5 w-5 mr-2" />
          {todaysDrop.completed ? "Completed Today" : 
           todaysDrop.itemsDone > 0 ? "Continue Drop" : "Start Drop"}
        </Button>

        {todaysDrop.completed && (
          <div className="text-center">
            <p className="text-slate-400 mb-4">
              Great job! Your streak has been updated. Come back tomorrow for your next Daily Drop!
            </p>
            <Button
              onClick={() => setLocation("/practice")}
              className="bg-blue-600 hover:bg-blue-700 text-white mr-3"
              data-testid="button-practice"
            >
              Continue Practicing
            </Button>
            <Button
              onClick={() => setLocation("/progress")}
              variant="outline"
              className="border-slate-600 text-slate-300"
              data-testid="button-view-progress"
            >
              View Your Progress
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}