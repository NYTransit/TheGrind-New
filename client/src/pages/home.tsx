import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { useState, useEffect } from "react";
import { 
  Flame,
  Coins,
  Info,
  Lightbulb,
  Check,
  Dumbbell,
  TrendingUp,
  Trophy,
  CheckCircle
} from "lucide-react";

import type { ProgressResponse, DailyDropResponse } from "@/types/api";
import { useBaselineCompletion } from "@/hooks/useBaselineCompletion";

// Import the new generated QuickTips
import { QUICK_TIPS } from "@/data/quicktips_2025-08-19";

// Header Strip Component - Strengthened Welcome Back Section
function HeaderStrip({ 
  userName, 
  predictedScore, 
  englishBaselineScore, 
  mathBaselineScore, 
  streak, 
  totalXP, 
  itemsDone,
  baselineCompleted,
  englishCompleted,
  mathCompleted
}: {
  userName: string;
  predictedScore: number | null;
  englishBaselineScore: number | null;
  mathBaselineScore: number | null;
  streak: number;
  totalXP: number;
  itemsDone: number;
  baselineCompleted: boolean;
  englishCompleted?: boolean;
  mathCompleted?: boolean;
}) {
  // Calculate next milestone for progress framing (50 points above baseline)
  const getNextMilestone = (score: number): number => {
    return score + 50;
  };

  const nextMilestone = predictedScore ? getNextMilestone(predictedScore) : null;

  // Use actual baseline scores instead of converting levels
  const englishScore = englishBaselineScore;
  const mathScore = mathBaselineScore;

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-6">
      <div className="flex items-start justify-between">
        {/* Left side - Welcome section with improved hierarchy */}
        <div className="flex-1">
          {/* Line 1: Greeting */}
          <div className="text-[22px] font-bold text-slate-900 dark:text-white mb-1">
            Welcome back, {userName}.
          </div>
          
          {/* Conditional content based on baseline completion */}
          {baselineCompleted && predictedScore ? (
            <>
              {/* State 1: Full baseline complete */}
              <div className="flex items-center gap-2 mb-3">
                <div className="text-[20px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  <span className="px-3 py-1 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-full font-semibold">
                    Baseline set: {predictedScore}
                  </span>
                </div>
              </div>
              
              {/* English and Math scores - secondary hierarchy */}
              {englishScore && mathScore && (
                <div className="text-sm text-slate-600 dark:text-slate-300 font-medium mb-4">
                  English {englishScore} · Math {mathScore}
                </div>
              )}
              
              {/* Forward-looking cue for baseline completed */}
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {nextMilestone ? (
                  `Next step: start a Daily Drop to push past ${nextMilestone}.`
                ) : (
                  "Next step: start a Daily Drop to continue improving."
                )}
              </div>
            </>
          ) : (englishCompleted || mathCompleted) && (!baselineCompleted) ? (
            <>
              {/* State 2: Partial baseline complete */}
              <div className="text-[18px] font-semibold text-blue-600 dark:text-blue-400 mb-3 flex items-center gap-2">
                <Trophy className="w-5 h-5" />
                {englishCompleted && mathCompleted ? (
                  "Both sections complete! Processing your baseline..."
                ) : englishCompleted ? (
                  "English complete! Finish Math to unlock your predicted score."
                ) : (
                  "Math complete! Finish English to unlock your predicted score."
                )}
              </div>
              
              {/* Show available scores */}
              <div className="text-sm text-slate-600 dark:text-slate-300 font-medium mb-4">
                {englishCompleted && englishScore && "English " + englishScore}
                {englishCompleted && mathCompleted && englishScore && mathScore && " · "}
                {mathCompleted && mathScore && "Math " + mathScore}
                {englishCompleted && mathCompleted && (!englishScore || !mathScore) && "Calculating final scores..."}
              </div>
              
              {/* Forward-looking cue for partial baseline */}
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Next step: {englishCompleted && !mathCompleted ? (
                  "complete the Math baseline to unlock your predicted score."
                ) : !englishCompleted && mathCompleted ? (
                  "complete the English baseline to unlock your predicted score."
                ) : (
                  "your predicted score will be ready shortly!"
                )}
              </div>
            </>
          ) : (
            <>
              {/* State 3: No baseline complete */}
              <div className="text-[18px] font-semibold text-amber-600 dark:text-amber-400 mb-3">
                Complete your baseline to unlock your predicted score
              </div>
              
              {/* Forward-looking cue for no baseline */}
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Next step: finish your baseline to unlock your predicted score.
              </div>
            </>
          )}
        </div>

        {/* Right side - XP and Streak chips */}
        <div className="flex items-center gap-3 flex-shrink-0 ml-4">
          <div className="chip chip-xp">
            <Coins className="w-4 h-4" />
            XP {totalXP}
          </div>
          <div className="chip chip-streak">
            <Flame className="w-4 h-4" />
            Streak {streak}
          </div>
        </div>
      </div>
    </div>
  );
}

// Daily Drop Card Component
function DailyDropCard({ 
  mathCount, 
  englishCount, 
  estimatedMinutes, 
  itemsDone, 
  isCompleted, 
  onContinue, 
  onSwitchToPractice 
}: {
  mathCount: number;
  englishCount: number;
  estimatedMinutes: number;
  itemsDone: number;
  isCompleted: boolean;
  onContinue: () => void;
  onSwitchToPractice: () => void;
}) {
  const totalItems = 8;
  const progressPercentage = (itemsDone / totalItems) * 100;

  return (
    <div className="card-drop max-w-2xl">
      {/* Header and main action section - more compact */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-4 mb-4">
        <div className="flex-1">
          <h2 className="heading-2 mb-1">Today's Drop</h2>
          <p className="body-text text-sm mb-3">
            {mathCount} Math, {englishCount} English · about {estimatedMinutes} minutes
          </p>
          
          {/* Progress info moved up */}
          <div className="flex items-center gap-2 mb-3">
            <Info className="w-4 h-4" style={{ color: 'var(--primary-blue)' }} />
            <span className="body-label text-sm">Targeting areas for growth</span>
          </div>
        </div>

        {/* CTA Section moved up into white space */}
        <div className="flex flex-col gap-2 lg:items-end lg:min-w-[200px]">
          <button 
            className="btn-cta lg:w-full"
            onClick={isCompleted ? onSwitchToPractice : onContinue}
            data-testid={isCompleted ? "button-start-practice" : "button-continue-daily-drop"}
          >
            {isCompleted ? "Take Practice Tests" : (itemsDone > 0 ? "Continue Daily Drop" : "Start Daily Drop")}
          </button>

          {!isCompleted && (
            <button 
              className="text-[var(--primary-blue)] text-sm underline-offset-2 hover:underline text-center w-full"
              onClick={onSwitchToPractice}
              data-testid="link-switch-to-practice"
            >
              Switch to Practice instead
            </button>
          )}
        </div>
      </div>

      {/* Progress dots - compact */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {Array.from({ length: totalItems }).map((_, i) => (
            <div 
              key={i}
              className={`w-4 h-4 rounded-full flex items-center justify-center transition-all duration-150 ${
                i < itemsDone 
                  ? 'bg-[var(--success-green)]' 
                  : 'bg-gray-200'
              }`}
            >
              {i < itemsDone && <Check className="w-2.5 h-2.5 text-white" />}
            </div>
          ))}
        </div>
        
        {/* Progress indicator moved to right side */}
        {(itemsDone > 0) && (
          <span className="badge-new text-xs">
            {itemsDone} of {totalItems} complete
          </span>
        )}
      </div>
    </div>
  );
}

// Quick Tip Card Component
function QuickTipCard({ tip }: { tip: string }) {
  const [isNew, setIsNew] = useState(true);

  // Simulate new badge for 24 hours
  useEffect(() => {
    const timer = setTimeout(() => setIsNew(false), 3000); // Demo: 3 seconds instead of 24 hours
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="card-grind h-fit">
      <div className="flex items-center gap-2 mb-3">
        <Lightbulb className="w-4 h-4" style={{ color: 'var(--primary-blue)' }} />
        <h3 className="heading-2">Quick Tip</h3>
        {isNew && <span className="badge-new">New</span>}
      </div>
      <p className="body-text text-sm leading-relaxed">{tip}</p>
    </div>
  );
}

// Practice Card Component
function PracticeCard({ onStart }: { onStart: () => void }) {
  return (
    <div className="card-grind">
      <h3 className="heading-2 mb-1">Practice</h3>
      <p className="body-text mb-6">Custom drills</p>
      
      <button 
        className="btn-primary w-full mb-3"
        onClick={onStart}
        data-testid="button-start-custom-drill"
      >
        Start a custom drill
      </button>
      
      <p className="body-text text-sm">Ready to practice? Pick your topic and difficulty.</p>
    </div>
  );
}

// Progress Card Component
function ProgressCard({ 
  predictedScore, 
  goalScore, 
  goalDate, 
  onCheck 
}: { 
  predictedScore: number | null;
  goalScore: number;
  goalDate: string;
  onCheck: () => void;
}) {
  return (
    <div className="card-grind">
      <h3 className="heading-2 mb-1">Progress</h3>
      <p className="body-text mb-6">Track growth</p>
      
      <button 
        className="btn-primary w-full mb-3"
        onClick={onCheck}
        data-testid="button-check-growth"
      >
        Check your growth
      </button>
      
      <p className="body-text text-sm">
        Predicted {predictedScore || '—'} · Goal {goalScore} by {goalDate}
      </p>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { baselineCompleted } = useBaselineCompletion();

  const { data: progress } = useQuery({
    queryKey: ["/api/progress"],
  });

  const { data: dailyDrop } = useQuery({
    queryKey: ["/api/daily/today"],
  });

  // Type-safe progress data extraction
  const progressData = progress as ProgressResponse | undefined;

  const englishLevel = progressData?.levels?.english?.level || null;
  const mathLevel = progressData?.levels?.math?.level || null;
  const streak = progressData?.streak || 0;
  const totalXP = Object.values(progressData?.levels || {}).reduce(
    (sum: number, level) => sum + (level.xp || 0), 
    0
  );
  const predictedScore = progressData?.predictiveScores?.composite 
    ? Math.floor(progressData.predictiveScores.composite) 
    : null;
    
  // Extract individual section completion status and actual baseline scores
  const englishCompleted = (progressData as any)?.diagnostics?.english?.completed || false;
  const mathCompleted = (progressData as any)?.diagnostics?.math?.completed || false;
  const englishBaselineScore = (progressData as any)?.diagnostics?.english?.baselineScore || null;
  const mathBaselineScore = (progressData as any)?.diagnostics?.math?.baselineScore || null;
  
  // Get consistent goal date from progress data
  const goalDate = (progressData as any)?.user?.testDate ? 
    new Date((progressData as any).user.testDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 
    "Set date";
  
  const dailyDropData = dailyDrop as DailyDropResponse | undefined;
  const itemsDone = dailyDropData?.itemsDone || 0;
  const isCompleted = dailyDropData?.completed || false;
  
  // Random tip selection from generated tips
  const todaysTip = QUICK_TIPS[Math.floor(Math.random() * QUICK_TIPS.length)]?.tip_text || 
    "Highlight 3 to 5 keywords per question, not full sentences.";
  
  // Navigation handlers
  const handleDailyClick = () => setLocation("/daily");
  const handlePracticeClick = () => setLocation("/practice");
  const handleProgressClick = () => setLocation("/progress");

  return (
    <div style={{ backgroundColor: 'var(--page-background)' }} className="min-h-screen">
      {/* Header Strip */}
      <HeaderStrip
        userName={user?.firstName ? user.firstName.charAt(0).toUpperCase() + user.firstName.slice(1).toLowerCase() : "Brian"}
        predictedScore={predictedScore}
        englishBaselineScore={englishBaselineScore}
        mathBaselineScore={mathBaselineScore}
        streak={streak}
        totalXP={totalXP}
        itemsDone={itemsDone}
        baselineCompleted={Boolean(baselineCompleted)}
        englishCompleted={englishCompleted}
        mathCompleted={mathCompleted}
      />

      {/* Main Content */}
      <div className="max-w-[1120px] mx-auto px-6">
        {/* Top row - Daily Drop and Quick Tip */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Daily Drop Card - spans 2 columns on desktop */}
          <div className="lg:col-span-2">
            <DailyDropCard
              mathCount={3}
              englishCount={5}
              estimatedMinutes={5}
              itemsDone={itemsDone}
              isCompleted={isCompleted}
              onContinue={handleDailyClick}
              onSwitchToPractice={handlePracticeClick}
            />
          </div>

          {/* Quick Tip Card - spans 1 column on desktop */}
          <div className="lg:col-span-1">
            <QuickTipCard tip={todaysTip} />
          </div>
        </div>

        {/* Bottom row - Practice and Progress cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <PracticeCard onStart={handlePracticeClick} />
          <ProgressCard
            predictedScore={predictedScore}
            goalScore={1250}
            goalDate={goalDate}
            onCheck={handleProgressClick}
          />
        </div>
      </div>
    </div>
  );
}