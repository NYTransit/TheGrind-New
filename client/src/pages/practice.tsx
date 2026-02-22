import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Target, TrendingUp, Calendar, Timer, BookOpen, Calculator, Clock, RotateCcw, Award, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { BaselineRequiredModal } from "@/components/onboarding/BaselineRequiredModal";
import { useBaselineCompletion } from "@/hooks/useBaselineCompletion";
import SatTestDatePrompt from "@/components/SatTestDatePrompt";

interface PracticeSession {
  id: string;
  section: "english" | "math";
  domain: string;
  date: string;
  correctCount: number;
  totalCount: number;
  xpEarned: number;
}

export default function Practice() {
  const [practiceMode, setPracticeMode] = useState<"targeted" | "fulltest" | null>(null);
  const [selectedTrack, setSelectedTrack] = useState<"english" | "math">("english");
  const [selectedDomain, setSelectedDomain] = useState("all");
  const [challengeLevel, setChallengeLevel] = useState("balanced");
  const [questionCount, setQuestionCount] = useState("10");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { baselineCompleted } = useBaselineCompletion();
  const [showBaselineModal, setShowBaselineModal] = useState(false);
  
  // Only show modal if baseline is definitively not completed
  useEffect(() => {
    if (baselineCompleted === false) {
      setShowBaselineModal(true);
    } else if (baselineCompleted === true) {
      setShowBaselineModal(false);
    }
  }, [baselineCompleted]);

  const handleStartBaseline = () => {
    setShowBaselineModal(false);
    setLocation("/baseline");
  };

  // If baseline not completed, show modal and block page
  if (baselineCompleted === false) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <BaselineRequiredModal 
          isOpen={showBaselineModal}
          onStartBaseline={handleStartBaseline}
          onClose={() => setShowBaselineModal(false)}
        />
        <div className="text-center py-20">
          <div className="text-6xl mb-4">🔒</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Practice Locked</h2>
          <p className="text-gray-600">Complete your baseline assessment first to unlock practice modes.</p>
        </div>
      </div>
    );
  }

  // Calculate days until SAT from user's planned date
  const calculateDaysUntilSAT = () => {
    if (!user?.plannedSatDate) return null;
    
    try {
      // Handle different date formats that might be stored
      let satDate: Date;
      if (user.plannedSatDate.includes('-')) {
        // Format like "2025-12" or "2025-12-07"
        const parts = user.plannedSatDate.split('-');
        if (parts.length === 2) {
          // "2025-12" format - assume first SAT date of that month
          satDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, 7); // SATs are typically first Saturday
        } else {
          // "2025-12-07" format
          satDate = new Date(user.plannedSatDate);
        }
      } else {
        // Fallback for other formats
        satDate = new Date(user.plannedSatDate);
      }
      
      const today = new Date();
      const timeDiff = satDate.getTime() - today.getTime();
      const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
      
      return daysDiff > 0 ? daysDiff : 0;
    } catch (error) {
      console.warn('Error calculating SAT date:', error);
      return null;
    }
  };

  const satDaysLeft = calculateDaysUntilSAT();
  
  // Calculate next full test recommendation based on optimal spacing
  function calculateNextFullTestDays(daysUntilSAT: number | null): number | null {
    if (!daysUntilSAT || daysUntilSAT <= 7) return null; // Too close to SAT
    
    // We recommend 2 full tests: one at roughly 2/3 through prep, one at 1/3 through
    const totalPrepDays = daysUntilSAT - 7; // Stop full tests 1 week before SAT
    const firstTestDay = Math.floor(totalPrepDays * 2/3); // ~195 days from now
    const secondTestDay = Math.floor(totalPrepDays * 1/3); // ~97 days from now
    
    // Return the next upcoming test
    if (daysUntilSAT > firstTestDay) return firstTestDay;
    if (daysUntilSAT > secondTestDay) return secondTestDay;
    return null; // No more full tests recommended
  }
  
  const nextFullTestDays = calculateNextFullTestDays(satDaysLeft);

  // Sample recent sessions data
  // Query actual practice sessions instead of using mock data
  const { data: recentSessions } = useQuery<PracticeSession[]>({
    queryKey: ["/api/practice/recent"],
    select: (data) => data || [],
  });

  const { data: practiceOptions } = useQuery({
    queryKey: ["/api/practice/options"],
  });

  const { data: userProgress } = useQuery({
    queryKey: ["/api/progress"],
  });

  const startPracticeMutation = useMutation({
    mutationFn: async (mode: "targeted" | "fulltest") => {
      if (mode === "targeted") {
        const sessionData = {
          type: mode,
          track: selectedTrack,
          domain: selectedDomain,
          skillFocus: challengeLevel,
          difficulty: challengeLevel,
          questionCount: parseInt(questionCount)
        };

        const response = await apiRequest("POST", "/api/practice/start", sessionData);
        return await response.json();
      } else {
        // For full test, just return success without API call since it's direct navigation
        return { success: true, mode: "fulltest", sessionId: "fulltest" };
      }
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Practice Session Started",
        description: `Let's lock in and level up!`,
      });
      // Navigate directly to first question
      if (variables === "fulltest") {
        setLocation("/practice-test");
      } else {
        setLocation(`/practice/${data.sessionId}/question/0`);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to start practice session",
        variant: "destructive",
      });
    }
  });

  const handleStartPractice = (mode: "targeted" | "fulltest") => {
    startPracticeMutation.mutate(mode);
  };

  // Utility functions
  const getChallengeLabel = () => {
    switch (challengeLevel) {
      case "easy": return "Build Up";
      case "balanced": return "Mixed";  
      case "hard": return "Go Hard";
      default: return "Mixed";
    }
  };

  const getPercentage = (correct: number, total: number) => {
    return Math.round((correct / total) * 100);
  };



  // If mode is selected, show detailed settings
  if (practiceMode === "targeted") {
    const totalSteps = 4; // Now only 4 steps: track, domain, difficulty, count
    const completedSteps = [
      selectedTrack,
      selectedDomain, 
      challengeLevel,
      questionCount
    ].filter(Boolean).length;
    
    const progressPercentage = (completedSteps / totalSteps) * 100;
    const allSelectionsMade = completedSteps === totalSteps;

    const PillButton = ({ 
      children, 
      selected, 
      onClick, 
      emoji = "", 
      testId 
    }: { 
      children: React.ReactNode; 
      selected: boolean; 
      onClick: () => void; 
      emoji?: string;
      testId?: string;
    }) => (
      <button
        onClick={onClick}
        data-testid={testId}
        className={`
          px-6 py-3 rounded-full font-semibold text-sm transition-all duration-200 transform hover:scale-105 active:scale-95
          ${selected 
            ? 'bg-blue-600 text-white shadow-lg' 
            : 'bg-white text-gray-800 border-2 border-blue-300 hover:border-blue-500'
          }
        `}
      >
        {emoji && <span className="mr-2">{emoji}</span>}
        {children}
      </button>
    );

    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 to-indigo-900 text-white">
        <div className="container mx-auto px-4 py-6">
          <div className="max-w-3xl mx-auto">
            {/* Header */}
            <div className="text-center mb-8">
              <Button
                onClick={() => setPracticeMode(null)}
                variant="ghost"
                className="text-white hover:text-yellow-300 mb-4"
                data-testid="button-back-to-modes"
              >
                ← Back to Practice Modes
              </Button>
              <h1 className="text-4xl font-bold mb-6">🎯 Targeted Practice</h1>
              
              {/* Progress Bar */}
              <div className="w-full bg-white/20 rounded-full h-2 mb-8">
                <div 
                  className="bg-yellow-400 h-2 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>

            {/* Settings Card */}
            <div className="bg-white/10 backdrop-blur border-white/20 rounded-3xl p-8 space-y-8">
              
              {/* Step 1: Track Selection */}
              <div>
                <h2 className="text-2xl font-bold mb-2 text-yellow-300">What game you playin' today? 🎯</h2>
                <div className="flex gap-4 flex-wrap">
                  <PillButton
                    selected={selectedTrack === "english"}
                    onClick={() => setSelectedTrack("english")}
                    emoji="📚"
                    testId="button-track-english"
                  >
                    English
                  </PillButton>
                  <PillButton
                    selected={selectedTrack === "math"}
                    onClick={() => setSelectedTrack("math")}
                    emoji="🔢"
                    testId="button-track-math"
                  >
                    Math
                  </PillButton>
                </div>
              </div>

              {/* Step 2: Domain Selection */}
              <div>
                <h2 className="text-2xl font-bold mb-2 text-yellow-300">Where do you wanna level up? 📚</h2>
                <div className="flex gap-3 flex-wrap">
                  <PillButton
                    selected={selectedDomain === "all"}
                    onClick={() => setSelectedDomain("all")}
                    emoji="🎲"
                    testId="button-domain-variety"
                  >
                    Variety Pack
                  </PillButton>
                  {selectedTrack === "english" && (
                    <>
                      <PillButton
                        selected={selectedDomain === "Reading and Writing"}
                        onClick={() => setSelectedDomain("Reading and Writing")}
                        emoji="📖"
                        testId="button-domain-reading"
                      >
                        Reading
                      </PillButton>
                      <PillButton
                        selected={selectedDomain === "Standard English Conventions"}
                        onClick={() => setSelectedDomain("Standard English Conventions")}
                        emoji="✏️"
                        testId="button-domain-grammar"
                      >
                        Grammar
                      </PillButton>
                    </>
                  )}
                  {selectedTrack === "math" && (
                    <>
                      <PillButton
                        selected={selectedDomain === "Algebra"}
                        onClick={() => setSelectedDomain("Algebra")}
                        emoji="🔤"
                        testId="button-domain-algebra"
                      >
                        Algebra
                      </PillButton>
                      <PillButton
                        selected={selectedDomain === "Geometry"}
                        onClick={() => setSelectedDomain("Geometry")}
                        emoji="📐"
                        testId="button-domain-geometry"
                      >
                        Geometry
                      </PillButton>
                      <PillButton
                        selected={selectedDomain === "Statistics"}
                        onClick={() => setSelectedDomain("Statistics")}
                        emoji="📊"
                        testId="button-domain-stats"
                      >
                        Stats
                      </PillButton>
                    </>
                  )}
                </div>
              </div>

              {/* Step 3: Difficulty Level */}
              <div>
                <h2 className="text-2xl font-bold mb-2 text-yellow-300">Pick your challenge level 🎯</h2>
                <p className="text-sm text-gray-300 mb-4">How hard do you want these questions to be?</p>
                <div className="flex gap-4 flex-wrap">
                  <PillButton
                    selected={challengeLevel === "easy"}
                    onClick={() => setChallengeLevel("easy")}
                    emoji="🌱"
                    testId="button-difficulty-easy"
                  >
                    Build Up (Easier)
                  </PillButton>
                  <PillButton
                    selected={challengeLevel === "balanced"}
                    onClick={() => setChallengeLevel("balanced")}
                    emoji="⚖️"
                    testId="button-difficulty-balanced"
                  >
                    Mixed (Balanced)
                  </PillButton>
                  <PillButton
                    selected={challengeLevel === "hard"}
                    onClick={() => setChallengeLevel("hard")}
                    emoji="🔥"
                    testId="button-difficulty-hard"
                  >
                    Go Hard (Hardest)
                  </PillButton>
                </div>
              </div>

              {/* Step 4: Question Count */}
              <div>
                <h2 className="text-2xl font-bold mb-2 text-yellow-300">How many rounds you want? ⏱️</h2>
                <div className="flex gap-4 flex-wrap">
                  <PillButton
                    selected={questionCount === "5"}
                    onClick={() => setQuestionCount("5")}
                    emoji="⚡"
                    testId="button-count-5"
                  >
                    5
                  </PillButton>
                  <PillButton
                    selected={questionCount === "10"}
                    onClick={() => setQuestionCount("10")}
                    emoji="🎯"
                    testId="button-count-10"
                  >
                    10
                  </PillButton>
                  <PillButton
                    selected={questionCount === "20"}
                    onClick={() => setQuestionCount("20")}
                    emoji="💪"
                    testId="button-count-20"
                  >
                    20
                  </PillButton>
                </div>
              </div>
            </div>

            {/* Bottom CTA */}
            <div className="mt-8 text-center">
              <Button
                onClick={() => handleStartPractice("targeted")}
                disabled={!allSelectionsMade || startPracticeMutation.isPending}
                className={`
                  w-full max-w-md py-4 text-lg font-bold rounded-full transition-all duration-300 transform
                  ${allSelectionsMade 
                    ? 'bg-yellow-500 hover:bg-yellow-600 text-black hover:scale-105 shadow-xl' 
                    : 'bg-gray-600 text-gray-400 cursor-not-allowed'
                  }
                `}
                data-testid="button-start-targeted-practice"
              >
                {startPracticeMutation.isPending ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin w-5 h-5 border-2 border-black border-t-transparent rounded-full" />
                    Loading...
                  </div>
                ) : (
                  "Let's Grind 💪"
                )}
              </Button>
              
              {!allSelectionsMade && (
                <p className="text-sm text-gray-300 mt-3">
                  Complete all selections to unlock practice
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }



  // Main practice mode selection page
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 to-blue-900 text-white pb-24">
      {/* Animated background elements */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-32 left-16 w-40 h-40 border border-white rounded-full animate-pulse"></div>
        <div className="absolute bottom-32 right-20 w-32 h-32 border border-white rounded-full animate-ping"></div>
        <div className="absolute top-1/2 left-1/4 w-24 h-24 border border-white rounded-full animate-bounce"></div>
      </div>

      <div className="relative z-10 container mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="mb-16">
          <h1 className="text-6xl md:text-7xl font-black text-center mb-12" style={{ textShadow: '3px 3px 6px rgba(0,0,0,0.7)' }}>
            Lock In. Level Up. Let's Go.
          </h1>
          
          <div className="grid md:grid-cols-2 gap-8 max-w-6xl mx-auto">
            <div>
              <p className="text-xl leading-relaxed">
                This is your practice zone. Choose how you want to train today — go all-in on a full test run or drill the exact skills you want to sharpen. Every choice builds points, confidence, and gets your brain in game-day mode.
              </p>
            </div>
            <div>
              <p className="text-xl leading-relaxed">
                Not the Daily Drop — this is custom practice. You pick the focus, timing, and difficulty. Whether you've got five minutes or two hours, we've got SAT-style questions that keep you leveling up every time you log in.
              </p>
            </div>
          </div>
        </div>

        {/* SAT Test Date Prompt Banner */}
        {!user?.satTestDate && (
          <div className="mb-12 max-w-4xl mx-auto">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 backdrop-blur border border-white/20 rounded-2xl p-8 text-center shadow-lg">
              <h3 className="text-3xl font-bold text-white mb-3">
                Set Your SAT Date to Get Your Personalized Schedule
              </h3>
              <p className="text-lg text-white/90 mb-8">
                Stay on track and peak at the right time.
              </p>
              <div className="inline-block">
                <SatTestDatePrompt 
                  contextLocation="practice_page"
                  onSaved={(date) => {
                    // Optional: could trigger any client events here
                    console.log("SAT date saved:", date);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Choose Your Mode Section */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-center mb-12 text-yellow-300">Choose Your Mode</h2>
          
          <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {/* Targeted Practice Card */}
            <Card 
              className="bg-white/10 backdrop-blur border-white/20 hover:bg-white/15 transition-all duration-300 hover:scale-105 cursor-pointer"
              onClick={() => setPracticeMode("targeted")}
              data-testid="card-targeted-practice"
            >
              <CardContent className="p-8 text-center">
                <div className="w-20 h-20 bg-blue-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Target className="w-10 h-10 text-white" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Targeted Practice</h3>
                <p className="text-gray-200 mb-6 leading-relaxed">
                  Sharpen the exact skills you need for test day. Pick English or Math, then drill into specific topics or question types.
                </p>
                <Button 
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 text-lg transition-all duration-300 hover:scale-105"
                  data-testid="button-start-targeted"
                >
                  Start Targeted Practice
                </Button>
              </CardContent>
            </Card>

            {/* Full Practice Test Card */}
            <Card 
              className="bg-white/10 backdrop-blur border-white/20 hover:bg-white/15 transition-all duration-300 hover:scale-105 cursor-pointer"
              onClick={() => handleStartPractice("fulltest")}
              data-testid="card-full-practice-test"
            >
              <CardContent className="p-8 text-center">
                <div className="w-20 h-20 bg-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Timer className="w-10 h-10 text-white" />
                </div>
                <h3 className="text-2xl font-bold mb-4">Full Practice Run</h3>
                <p className="text-gray-200 mb-6 leading-relaxed">
                  Go head-to-head with a full-length, SAT-style test. Timer on, full pressure — the closest thing to game day. Nothing builds test stamina like this.
                </p>
                <Button 
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 text-lg transition-all duration-300 hover:scale-105 mb-4"
                  data-testid="button-send-it"
                >
                  Send It — Full Practice Test
                </Button>
                <div className="bg-yellow-900/30 rounded-lg p-4">
                  <p className="text-sm text-yellow-200">
                    <Calendar className="inline w-4 h-4 mr-2" />
                    {satDaysLeft !== null 
                      ? `Your SAT is in ${satDaysLeft} days — ${nextFullTestDays 
                          ? `your next full test drop is in ${nextFullTestDays} days.`
                          : "you're in the final stretch, focus on targeted practice instead of full tests."
                        }`
                      : "Set your SAT date to get your personalized schedule."
                    } Stay on track and peak at the right time.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Recent Sessions */}
        <div className="mb-16 max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold mb-8 text-yellow-300">Your Latest Grinds</h2>
          <p className="text-gray-200 mb-8">
            See what you've been up to and run it back if you want another shot. We track every question 
            so you can review, fix mistakes, and grab the XP you missed.
          </p>
          
          <div className="space-y-4">
            {!recentSessions || recentSessions.length === 0 ? (
              <Card className="bg-white/10 backdrop-blur border-white/20">
                <CardContent className="p-8 text-center">
                  <div className="text-6xl mb-4">🎯</div>
                  <h3 className="text-xl font-bold mb-2">No Practice Sessions Yet</h3>
                  <p className="text-gray-300 mb-4">
                    Start your first targeted practice session to see your grind history here. 
                    Every session gets tracked so you can review performance and run it back.
                  </p>
                </CardContent>
              </Card>
            ) : (
              recentSessions.map((session) => (
              <Card key={session.id} className="bg-white/10 backdrop-blur border-white/20">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center">
                        {session.section === "english" ? (
                          <BookOpen className="w-6 h-6 text-white" />
                        ) : (
                          <Calculator className="w-6 h-6 text-white" />
                        )}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold capitalize">{session.section} {session.domain}</h3>
                        <p className="text-gray-300 text-sm flex items-center">
                          <Clock className="w-4 h-4 mr-1" />
                          {session.date} • {session.correctCount}/{session.totalCount} correct
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center space-x-4">
                        <div className="text-center">
                          <div className={`text-2xl font-bold ${
                            getPercentage(session.correctCount, session.totalCount) >= 80 
                              ? 'text-green-400' 
                              : getPercentage(session.correctCount, session.totalCount) >= 60 
                                ? 'text-yellow-400' 
                                : 'text-red-400'
                          }`}>
                            {getPercentage(session.correctCount, session.totalCount)}%
                          </div>
                          <div className="text-xs text-gray-400">+{session.xpEarned} XP</div>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="border-white text-white hover:bg-white/10"
                          data-testid={`button-run-it-back-${session.id}`}
                        >
                          <RotateCcw className="w-4 h-4 mr-1" />
                          Run It Back
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              ))
            )}
          </div>
        </div>

        {/* Your Grind Map to Test Day */}
        <Card className="bg-white/10 backdrop-blur border-white/20 max-w-4xl mx-auto">
          <CardContent className="p-8">
            <h2 className="text-3xl font-bold mb-6 text-yellow-300 flex items-center">
              <Award className="mr-3 w-8 h-8" />
              Your Grind Map to Test Day
            </h2>
            <p className="text-gray-200 mb-8 text-lg">
              Here's the deal — we're not guessing here. Based on your SAT date, we'll give you a plan that mixes 
              targeted drills with full tests, spaced out so you're always building up, never burning out.
            </p>
            
            <div className="grid md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold">Days Until SAT</span>
                  <Badge className="bg-yellow-500 text-black text-lg px-4 py-2">{satDaysLeft} days</Badge>
                </div>
                
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>Progress to Test Day</span>
                    <span>68% Complete</span>
                  </div>
                  <Progress value={68} className="h-3" />
                </div>
                
                <div className="space-y-3">
                  <div className="flex items-center">
                    <Zap className="w-5 h-5 text-yellow-400 mr-3" />
                    <span>Next Full Test: In 6 days</span>
                  </div>
                  <div className="flex items-center">
                    <TrendingUp className="w-5 h-5 text-green-400 mr-3" />
                    <span>Focus This Week: Reading Comprehension</span>
                  </div>
                  <div className="flex items-center">
                    <Target className="w-5 h-5 text-blue-400 mr-3" />
                    <span>Current Score Projection: {(userProgress as any)?.predictiveScores?.composite ? Math.round((userProgress as any).predictiveScores.composite) : 1360}</span>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-yellow-900/30 to-orange-900/30 rounded-lg p-6">
                <h3 className="text-xl font-bold mb-4 text-yellow-300">This Week's Focus</h3>
                <ul className="space-y-2 text-sm">
                  <li>• Complete 2 targeted English reading sessions</li>
                  <li>• Strengthen developing math concepts (Algebra)</li>
                  <li>• Review last practice test mistakes</li>
                  <li>• Take timed section practice on Friday</li>
                </ul>
              </div>
            </div>
            
            <div className="mt-8 text-center">
              <p className="text-lg text-gray-200 mb-4">
                Follow the plan, keep stacking XP, and watch your projected score climb. 
                Every session here matters — stay locked in and the results will follow.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}