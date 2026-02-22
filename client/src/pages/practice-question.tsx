import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import QuestionCard from "@/components/question/question-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, CheckCircle, XCircle, Trophy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { cleanExplanationText } from "@/utils/text-formatting";

interface PracticeQuestion {
  item: {
    id: string;
    section: string;
    domain: string;
    subskill: string;
    levelTag: number;
    stemHtml: string;
    stemTex?: string;
    passageHtml?: string;
    choiceA: string;
    choiceB: string;
    choiceC: string;
    choiceD: string;
    correctChoice: string;
    explanationHtml?: string;
    expectedSeconds: number;
    calculatorAllowed: boolean;
  };
  sessionId: string;
  questionIndex: number;
  totalQuestions: number;
}

interface SubmissionResult {
  correct: boolean;
  correctChoice: string;
  explanation: string;
  xpEarned: number;
  timingBucket: string;
  nextQuestionIndex: number;
}

export default function PracticeQuestion() {
  const { sessionId, questionIndex } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showResult, setShowResult] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<SubmissionResult | null>(null);

  const currentIndex = parseInt(questionIndex || "0");

  // Fetch the current practice question
  const { data: questionData, isLoading, error } = useQuery<PracticeQuestion>({
    queryKey: ['/api/practice', sessionId, 'question', questionIndex],
    queryFn: async () => {
      const response = await fetch(`/api/practice/${sessionId}/question/${questionIndex}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || `HTTP ${response.status}: Failed to fetch practice question`);
      }
      return response.json();
    },
    enabled: !!sessionId && !!questionIndex,
    retry: (failureCount, error: any) => {
      // Don't retry auth errors
      if (error?.message?.includes('401') || error?.message?.includes('Authentication')) {
        return false;
      }
      return failureCount < 3;
    }
  });

  // Submit answer mutation
  const submitAnswerMutation = useMutation({
    mutationFn: async ({ choice, seconds }: { choice: string; seconds: number }) => {
      const response = await fetch(`/api/practice/${sessionId}/submit`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: questionData?.item.id,
          choice,
          seconds,
          questionIndex: currentIndex
        })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || `HTTP ${response.status}: Failed to submit answer`);
      }
      return response.json();
    },
    onSuccess: (result: SubmissionResult) => {
      console.log("=== Submission Success ===");
      console.log("Received result:", result);
      console.log("nextQuestionIndex:", result.nextQuestionIndex);
      console.log("Setting submission result and showing result");
      
      setSubmissionResult(result);
      setShowResult(true);
      
      toast({
        title: result.correct ? "Correct!" : "Incorrect",
        description: result.correct 
          ? `+${result.xpEarned} XP earned!` 
          : "Review the explanation and keep practicing!",
        variant: result.correct ? "default" : "destructive"
      });

      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['/api/practice'] });
    },
    onError: (error: any) => {
      toast({
        title: "Submission Error",
        description: error.message || "Failed to submit answer",
        variant: "destructive"
      });
    }
  });

  const handleSubmit = (choice: string, seconds: number) => {
    submitAnswerMutation.mutate({ choice, seconds });
  };

  const handleNextQuestion = () => {
    console.log("=== Next Question Button Clicked ===");
    console.log("submissionResult:", submissionResult);
    console.log("questionData:", questionData);
    console.log("currentIndex:", currentIndex);
    console.log("sessionId:", sessionId);
    console.log("current URL:", window.location.pathname);
    
    if (!submissionResult) {
      console.log("❌ No submission result available");
      toast({
        title: "Navigation Error",
        description: "Please complete the current question first.",
        variant: "destructive"
      });
      return;
    }

    console.log("Next question logic:", {
      nextQuestionIndex: submissionResult.nextQuestionIndex,
      totalQuestions: questionData?.totalQuestions,
      sessionId,
      isSessionComplete: submissionResult.nextQuestionIndex >= (questionData?.totalQuestions || 0)
    });

    if (submissionResult.nextQuestionIndex >= (questionData?.totalQuestions || 0)) {
      // Practice session complete
      console.log("🏁 Session complete - redirecting to progress");
      toast({
        title: "Practice Complete!",
        description: "Great work! Your progress has been saved.",
        variant: "default"
      });
      setLocation("/progress");
    } else {
      // Go to next question
      const nextUrl = `/practice/${sessionId}/question/${submissionResult.nextQuestionIndex}`;
      console.log("🔄 Navigating to next question:", nextUrl);
      console.log("Current location before navigation:", window.location.pathname);
      
      try {
        setLocation(nextUrl);
        console.log("✅ setLocation called successfully");
        
        // Add debugging for navigation state
        setTimeout(() => {
          console.log("Navigation check after 1s:");
          console.log("- Expected URL:", nextUrl);
          console.log("- Actual URL:", window.location.pathname);
          console.log("- Match:", window.location.pathname === nextUrl);
          
          if (window.location.pathname !== nextUrl) {
            console.log("❌ Navigation failed - URL mismatch");
            toast({
              title: "Navigation Issue",
              description: "Having trouble loading the next question. Please check your connection.",
              variant: "destructive"
            });
          } else {
            console.log("✅ Navigation successful");
          }
        }, 1000);
      } catch (error) {
        console.error("❌ Navigation error:", error);
        toast({
          title: "Navigation Failed",
          description: "Unable to proceed to next question. Please try refreshing the page.",
          variant: "destructive"
        });
      }
    }
  };

  const handleBackToSession = () => {
    setLocation(`/practice/${sessionId}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Unable to Load Question</h2>
          <p className="text-slate-400 mb-4">
            {error.message?.includes('401') || error.message?.includes('Authentication') 
              ? "Please sign in to continue your practice session." 
              : "There was an error loading the practice question."}
          </p>
          <div className="space-x-4">
            <Button onClick={handleBackToSession}>Back to Practice Session</Button>
            <Button variant="outline" onClick={() => setLocation("/auth/signin")}>
              Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!questionData) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Question Not Found</h2>
          <p className="text-slate-400 mb-4">Unable to load the practice question.</p>
          <Button onClick={handleBackToSession}>Back to Practice Session</Button>
        </div>
      </div>
    );
  }

  if (showResult && submissionResult) {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={handleBackToSession}
              className="text-slate-400 hover:text-white mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Session
            </Button>
            
            <div className="flex items-center gap-3 mb-2">
              {submissionResult.correct ? (
                <CheckCircle className="h-8 w-8 text-green-400" />
              ) : (
                <XCircle className="h-8 w-8 text-red-400" />
              )}
              <h1 className="text-2xl font-bold">
                {submissionResult.correct ? "Correct!" : "Not Quite"}
              </h1>
            </div>
            
            <div className="flex items-center gap-4">
              <Badge className="bg-blue-500/20 text-blue-400">
                Question {currentIndex + 1} of {questionData.totalQuestions}
              </Badge>
              <Badge className={submissionResult.correct ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}>
                {submissionResult.correct ? `+${submissionResult.xpEarned} XP` : "0 XP"}
              </Badge>
              <Badge className="bg-purple-500/20 text-purple-400">
                {submissionResult.timingBucket}
              </Badge>
            </div>
          </div>

          {/* Explanation */}
          <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-400" />
              Explanation
            </h3>
            <div 
              className="text-slate-200 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: cleanExplanationText(submissionResult.explanation) }}
            />
            <div className="mt-4 p-3 bg-slate-700/50 rounded border-l-4 border-green-400">
              <p className="text-sm text-slate-300">
                <strong>Correct Answer:</strong> {submissionResult.correctChoice}
              </p>
            </div>
          </div>

          {/* Next Question Button */}
          <div className="text-center space-y-3">
            <Button
              onClick={handleNextQuestion}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3"
              data-testid="button-next-question"
            >
              {submissionResult.nextQuestionIndex >= (questionData.totalQuestions || 0) 
                ? "Complete Session" 
                : "Next Question"
              }
            </Button>
            
            {/* Fallback navigation if authentication issues */}
            <div className="text-sm text-slate-400">
              <p>Having trouble? Try <Button variant="link" className="h-auto p-0 text-blue-400" onClick={() => setLocation("/practice")}>returning to practice menu</Button></p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <QuestionCard
        item={questionData.item}
        passage={questionData.item.passageHtml ? {
          id: questionData.item.id,
          text: questionData.item.passageHtml,
          length_type: "medium"
        } : undefined}
        track={questionData.item.section === 'english' ? 'english' : 'math'}
        level={questionData.item.levelTag}
        questionNumber={currentIndex + 1}
        totalQuestions={questionData.totalQuestions}
        onSubmit={handleSubmit}
        onSaveAndExit={handleBackToSession}
        isSubmitted={showResult}
        showExplanations={false}
      />
    </div>
  );
}