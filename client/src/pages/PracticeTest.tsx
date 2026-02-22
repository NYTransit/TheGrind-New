import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Clock, Calculator, BookOpen, AlertCircle, Play, Pause, Flag, ArrowRight, X, Lock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// Digital SAT section structure
interface DigitalSATSection {
  id: 'reading_writing' | 'math';
  name: string;
  totalQuestions: number;
  totalMinutes: number;
  moduleQuestions: number;
  moduleMinutes: number;
  allowCalculator: boolean;
  description: string;
  coverageTags: string[];
}

const DIGITAL_SAT_SECTIONS: DigitalSATSection[] = [
  {
    id: 'reading_writing',
    name: 'Reading & Writing',
    totalQuestions: 54,
    totalMinutes: 64,
    moduleQuestions: 27,
    moduleMinutes: 32,
    allowCalculator: false,
    description: '2 modules • adaptive',
    coverageTags: ['Information and Ideas', 'Craft and Structure', 'Expression of Ideas', 'Standard English Conventions']
  },
  {
    id: 'math',
    name: 'Math (Calculator allowed)',
    totalQuestions: 44,
    totalMinutes: 70,
    moduleQuestions: 22,
    moduleMinutes: 35,
    allowCalculator: true,
    description: '2 modules • adaptive',
    coverageTags: ['Algebra', 'Advanced Math', 'Problem Solving and Data Analysis', 'Geometry and Trig Basics']
  }
];

type TestState = 'not_started' | 'in_progress_m1' | 'in_break' | 'in_progress_m2' | 'completed';

interface PracticeSession {
  id?: string;
  state: TestState;
  section: 'reading_writing' | 'math';
  moduleNumber: 1 | 2;
  routeTaken?: 'easy' | 'hard';
  remainingTime?: number;
  breakStartTime?: Date;
  metadata?: any;
}

export default function PracticeTest() {
  const { user, isLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  
  // Session state
  const [sessions, setSessions] = useState<Record<string, PracticeSession>>({
    reading_writing: { state: 'not_started', section: 'reading_writing', moduleNumber: 1 },
    math: { state: 'not_started', section: 'math', moduleNumber: 1 }
  });
  
  const [currentSession, setCurrentSession] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [breakTimeRemaining, setBreakTimeRemaining] = useState<number>(0);
  const [showFormulaSheet, setShowFormulaSheet] = useState(false);
  const [showTestRules, setShowTestRules] = useState(false);

  // Authentication check
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to access practice tests",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/auth/signin";
      }, 2000);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  // Timer effects
  useEffect(() => {
    if (isTimerActive && timeRemaining > 0) {
      const timer = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleTimeUp();
            return 0;
          }
          
          // Warnings
          if (prev === 300) { // 5 minutes
            toast({
              title: "5 minutes remaining",
              description: "Time is running low!",
              variant: "destructive",
            });
          } else if (prev === 60) { // 1 minute
            toast({
              title: "1 minute remaining",
              description: "Submit your answers now!",
              variant: "destructive",
            });
          }
          
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [isTimerActive, timeRemaining]);

  // Break timer effect
  useEffect(() => {
    if (breakTimeRemaining > 0) {
      const timer = setInterval(() => {
        setBreakTimeRemaining(prev => prev > 0 ? prev - 1 : 0);
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [breakTimeRemaining]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const startSection = async (sectionId: 'reading_writing' | 'math') => {
    try {
      const response = await apiRequest('POST', '/api/practice-test/start', { 
        section: sectionId 
      });
      
      if (!response.ok) {
        if (response.status === 401) {
          toast({
            title: "Sign In Required",
            description: "Please sign in with a real account to access practice tests",
            variant: "destructive",
          });
          // Redirect to sign in
          setTimeout(() => {
            window.location.href = "/auth/signin";
          }, 2000);
          return;
        }
        throw new Error(`HTTP ${response.status}`);
      }
      
      const sessionData = await response.json();
      
      const section = DIGITAL_SAT_SECTIONS.find(s => s.id === sectionId)!;
      const newTime = section.moduleMinutes * 60;
      
      setSessions(prev => ({
        ...prev,
        [sectionId]: {
          ...prev[sectionId],
          id: sessionData.id,
          state: 'in_progress_m1',
          remainingTime: newTime
        }
      }));
      
      setCurrentSession(sectionId);
      setTimeRemaining(newTime);
      setIsTimerActive(true);
      
      toast({
        title: `${section.name} Started`,
        description: `Module 1 of 2 • ${section.moduleMinutes} minutes`,
      });
    } catch (error) {
      console.error('Practice test start error:', error);
      toast({
        title: "Error",
        description: "Failed to start practice test. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleTimeUp = () => {
    setIsTimerActive(false);
    toast({
      title: "Time's Up!",
      description: "Module automatically submitted",
      variant: "destructive",
    });
    // Auto-submit logic here
    finishModule();
  };

  const finishModule = async () => {
    if (!currentSession) return;
    
    const session = sessions[currentSession];
    const section = DIGITAL_SAT_SECTIONS.find(s => s.id === currentSession)!;
    
    if (session.moduleNumber === 1) {
      // Start break before Module 2
      setSessions(prev => ({
        ...prev,
        [currentSession]: {
          ...prev[currentSession],
          state: 'in_break',
          moduleNumber: 2
        }
      }));
      
      setBreakTimeRemaining(10 * 60); // 10 minute break
      setIsTimerActive(false);
      
      toast({
        title: "Module 1 Complete!",
        description: "Take a 10-minute break before Module 2",
      });
    } else {
      // Finish section
      setSessions(prev => ({
        ...prev,
        [currentSession]: {
          ...prev[currentSession],
          state: 'completed'
        }
      }));
      
      setCurrentSession(null);
      setIsTimerActive(false);
      
      toast({
        title: `${section.name} Complete!`,
        description: "Great job finishing this section",
      });
    }
  };

  const startModule2 = () => {
    if (!currentSession) return;
    
    const section = DIGITAL_SAT_SECTIONS.find(s => s.id === currentSession)!;
    const newTime = section.moduleMinutes * 60;
    
    setSessions(prev => ({
      ...prev,
      [currentSession]: {
        ...prev[currentSession],
        state: 'in_progress_m2',
        remainingTime: newTime
      }
    }));
    
    setTimeRemaining(newTime);
    setIsTimerActive(true);
    setBreakTimeRemaining(0);
    
    toast({
      title: `${section.name} Module 2`,
      description: `${section.moduleMinutes} minutes remaining`,
    });
  };

  const skipBreak = () => {
    setBreakTimeRemaining(0);
    startModule2();
  };

  const calculateOverallProgress = () => {
    const rwSession = sessions.reading_writing;
    const mathSession = sessions.math;
    
    let completed = 0;
    let total = 4; // 2 modules × 2 sections
    
    if (rwSession.state === 'in_progress_m1' || rwSession.state === 'in_break') completed += 0.5;
    if (rwSession.state === 'in_progress_m2') completed += 1.5;
    if (rwSession.state === 'completed') completed += 2;
    
    if (mathSession.state === 'in_progress_m1' || mathSession.state === 'in_break') completed += 0.5;
    if (mathSession.state === 'in_progress_m2') completed += 1.5;
    if (mathSession.state === 'completed') completed += 2;
    
    return (completed / total) * 100;
  };

  const getButtonText = (session: PracticeSession) => {
    switch (session.state) {
      case 'not_started': return 'Start';
      case 'in_progress_m1':
      case 'in_progress_m2': 
        return currentSession === session.section ? 'Continue' : 'Resume';
      case 'in_break': return 'Resume';
      case 'completed': return 'Review';
      default: return 'Start';
    }
  };

  const getButtonVariant = (session: PracticeSession) => {
    switch (session.state) {
      case 'not_started': return 'default';
      case 'in_progress_m1':
      case 'in_progress_m2':
      case 'in_break': return 'secondary';
      case 'completed': return 'outline';
      default: return 'default';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  // Break screen
  if (currentSession && breakTimeRemaining > 0) {
    const section = DIGITAL_SAT_SECTIONS.find(s => s.id === currentSession)!;
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Card className="max-w-md mx-auto">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Break Time</CardTitle>
            <p className="text-gray-600">
              Take a break before {section.name} Module 2
            </p>
          </CardHeader>
          <CardContent className="text-center space-y-6">
            <div className="text-6xl font-mono font-bold text-blue-600">
              {formatTime(breakTimeRemaining)}
            </div>
            <p className="text-sm text-gray-600">
              Break ends automatically, or skip when you're ready
            </p>
            <div className="space-y-2">
              <Button 
                onClick={startModule2} 
                className="w-full"
                data-testid="button-start-module2"
              >
                <ArrowRight className="w-4 h-4 mr-2" />
                Start Module 2
              </Button>
              <Button 
                variant="outline" 
                onClick={skipBreak}
                className="w-full"
                data-testid="button-skip-break"
              >
                Skip Break
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 text-white pb-24">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-black mb-4">
            Full-Length Digital SAT Practice Test
          </h1>
          <p className="text-xl text-gray-300 mb-8">
            Modeled on the digital SAT timing and structure
          </p>
        </div>

        {/* Two Section Cards */}
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto mb-8">
          {DIGITAL_SAT_SECTIONS.map((section) => {
            const session = sessions[section.id];
            const isUnlocked = section.id === 'reading_writing' || sessions.reading_writing.state === 'completed';
            
            return (
              <Card 
                key={section.id}
                className={`bg-white/10 backdrop-blur border-white/20 ${
                  isUnlocked ? 'hover:bg-white/15 transition-all duration-300' : 'opacity-50'
                }`}
                data-testid={`card-${section.id}`}
              >
                <CardHeader className="text-center pt-8 pb-6">
                  <div className="w-20 h-20 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                    {section.allowCalculator ? (
                      <Calculator className="w-10 h-10 text-white" />
                    ) : (
                      <BookOpen className="w-10 h-10 text-white" />
                    )}
                  </div>
                  <CardTitle className="text-3xl font-bold mb-4">{section.name}</CardTitle>
                  <div className="flex items-center justify-center gap-4 text-lg text-gray-200 mb-2">
                    <span>{section.totalQuestions} questions</span>
                    <span>•</span>
                    <span>{section.totalMinutes} minutes</span>
                  </div>
                  <p className="text-base text-gray-300">{section.description}</p>
                </CardHeader>
                
                <CardContent className="text-center px-8 pb-8">
                  {session.state !== 'not_started' && (
                    <div className="mb-6 p-4 bg-white/10 rounded-lg">
                      <div className="text-sm text-gray-300 mb-1">Progress</div>
                      <div className="text-lg font-semibold">
                        {session.state === 'completed' ? 'Completed' : 
                         session.state === 'in_break' ? 'Break - Module 2 Ready' :
                         session.state === 'in_progress_m1' ? 'Module 1 in Progress' :
                         session.state === 'in_progress_m2' ? 'Module 2 in Progress' : 'Ready'
                        }
                      </div>
                    </div>
                  )}
                  
                  {!isUnlocked ? (
                    <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                      <div className="flex items-center justify-center mb-3">
                        <Lock className="w-5 h-5 text-gray-300 mr-2" />
                        <span className="text-lg font-semibold text-gray-200">
                          Locked until you finish Reading & Writing
                        </span>
                      </div>
                      <p className="text-sm text-gray-400">
                        Unlocked after completing Reading & Writing
                      </p>
                    </div>
                  ) : (
                    <Button 
                      onClick={() => startSection(section.id)}
                      variant={getButtonVariant(session) as any}
                      className="w-full py-4 text-lg font-semibold rounded-lg"
                      data-testid={`button-${getButtonText(session).toLowerCase()}-${section.id}`}
                    >
                      {getButtonText(session)}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Summary Strip */}
        <Card className="bg-white/10 backdrop-blur border-white/20 max-w-4xl mx-auto mb-8">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="text-center md:text-left">
                <div className="text-2xl font-bold mb-1">Total: 98 questions • 134 minutes</div>
                <Progress value={calculateOverallProgress()} className="w-64 h-2" />
                <div className="text-sm text-gray-300 mt-1">
                  {Math.round(calculateOverallProgress())}% complete
                </div>
              </div>
              
              <div className="flex gap-3">
                <Button 
                  variant="outline" 
                  onClick={() => setShowFormulaSheet(true)}
                  data-testid="button-formula-sheet"
                >
                  <BookOpen className="w-4 h-4 mr-2" />
                  Formula Sheet
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setShowTestRules(true)}
                  data-testid="button-test-rules"
                >
                  <AlertCircle className="w-4 h-4 mr-2" />
                  Test Rules
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer Disclaimer */}
        <div className="text-center">
          <p className="text-xs text-gray-400 max-w-2xl mx-auto">
            SAT is a registered trademark of the College Board. This practice test is not affiliated with or endorsed by the College Board.
          </p>
        </div>
      </div>

      {/* Formula Sheet Modal */}
      <Dialog open={showFormulaSheet} onOpenChange={setShowFormulaSheet}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-center">SAT Math Reference Sheet</DialogTitle>
            <p className="text-sm text-gray-600 text-center">
              These formulas are provided on the official Digital SAT math sections
            </p>
          </DialogHeader>
          
          <div className="space-y-6 p-4">
            {/* Area and Perimeter */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-blue-600">Area and Perimeter</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Circle</div>
                  <div>Area: A = πr²</div>
                  <div>Circumference: C = 2πr</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Rectangle</div>
                  <div>Area: A = lw</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Triangle</div>
                  <div>Area: A = ½bh</div>
                </div>
              </div>
            </div>

            {/* Volume */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-green-600">Volume</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Rectangular Prism</div>
                  <div>V = lwh</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Right Circular Cylinder</div>
                  <div>V = πr²h</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Sphere</div>
                  <div>V = ⁴⁄₃πr³</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Right Circular Cone</div>
                  <div>V = ⅓πr²h</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Square-Based Pyramid</div>
                  <div>V = ⅓lwh</div>
                </div>
              </div>
            </div>

            {/* Special Right Triangles */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-purple-600">Special Right Triangles</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">45-45-90 Triangle</div>
                  <div>Side ratio: x : x : x√2</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">30-60-90 Triangle</div>
                  <div>Side ratio: x : x√3 : 2x</div>
                </div>
              </div>
            </div>

            {/* Key Facts */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-orange-600">Important Facts</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded">
                  <div>• Triangle angles sum to 180°</div>
                  <div>• Circle contains 360°</div>
                  <div>• Circle contains 2π radians</div>
                </div>
                <div className="p-3 bg-gray-50 rounded">
                  <div className="font-medium">Pythagorean Theorem</div>
                  <div>c² = a² + b²</div>
                </div>
              </div>
            </div>
            
            <div className="text-sm text-gray-600 bg-yellow-50 p-3 rounded">
              <strong>Note:</strong> This reference sheet only includes geometry formulas. 
              You'll need to memorize algebra, statistics, and advanced math formulas 
              (like the quadratic formula) as they're not provided on the test.
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Test Rules Modal */}
      <Dialog open={showTestRules} onOpenChange={setShowTestRules}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-center">Digital SAT Test Rules</DialogTitle>
            <p className="text-sm text-gray-600 text-center">
              Important guidelines for taking the Digital SAT
            </p>
          </DialogHeader>
          
          <div className="space-y-6 p-4">
            {/* Timing */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-blue-600">Timing & Structure</h3>
              <div className="space-y-2 text-sm">
                <div>• <strong>Total Time:</strong> 2 hours and 14 minutes</div>
                <div>• <strong>Reading & Writing:</strong> 2 modules, 32 minutes each (64 total)</div>
                <div>• <strong>Math:</strong> 2 modules, 35 minutes each (70 total)</div>
                <div>• <strong>Break:</strong> 10 minutes between subjects</div>
                <div>• You cannot go back to previous modules once time expires</div>
                <div>• Each module adapts based on your performance in the previous module</div>
              </div>
            </div>

            {/* Calculator Policy */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-green-600">Calculator Policy</h3>
              <div className="space-y-2 text-sm">
                <div>• <strong>Reading & Writing:</strong> No calculator allowed</div>
                <div>• <strong>Math:</strong> Calculator allowed for all questions</div>
                <div>• Built-in Desmos calculator provided in the testing app</div>
                <div>• You may also bring an approved physical calculator</div>
              </div>
            </div>

            {/* Navigation */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-purple-600">Navigation & Features</h3>
              <div className="space-y-2 text-sm">
                <div>• You can move freely within a module until time expires</div>
                <div>• Mark questions for review using the flag feature</div>
                <div>• Reference sheet available by clicking the "X²" button (math only)</div>
                <div>• Timer shows remaining time for current module</div>
                <div>• Answer choices can be changed until module ends</div>
              </div>
            </div>

            {/* Scoring */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-orange-600">Scoring</h3>
              <div className="space-y-2 text-sm">
                <div>• No penalty for wrong answers - always guess if unsure</div>
                <div>• Scores range from 400-1600 (200-800 per section)</div>
                <div>• Adaptive testing means harder questions = higher potential scores</div>
                <div>• Results available in 1-2 weeks after test date</div>
              </div>
            </div>

            {/* Test Day Tips */}
            <div>
              <h3 className="text-lg font-semibold mb-3 text-red-600">Key Strategies</h3>
              <div className="space-y-2 text-sm">
                <div>• Read questions carefully - they often contain specific requirements</div>
                <div>• Don't spend too much time on any single question</div>
                <div>• Use process of elimination to narrow down answer choices</div>
                <div>• Check your work when time permits</div>
                <div>• Answer every question - there's no guessing penalty</div>
              </div>
            </div>
            
            <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded">
              <strong>Digital SAT Advantage:</strong> The adaptive format means you'll see questions 
              appropriate to your skill level, leading to more precise scoring and a better testing experience.
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}