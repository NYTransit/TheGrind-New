import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Calendar, Target, BarChart3, Clock, Zap, Play } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { BaselineRequiredModal } from "@/components/onboarding/BaselineRequiredModal";
import { useBaselineCompletion } from "@/hooks/useBaselineCompletion";
import SatTestDatePrompt from "@/components/SatTestDatePrompt";
import { useAuth } from "@/hooks/useAuth";

export default function Progress() {
  const [, navigate] = useLocation();
  const { baselineCompleted } = useBaselineCompletion();
  const { user } = useAuth();
  const [showBaselineModal, setShowBaselineModal] = useState(false);
  
  // Only show modal if baseline is definitively not completed  
  useEffect(() => {
    if (baselineCompleted === false) {
      setShowBaselineModal(true);
    } else if (baselineCompleted === true) {
      setShowBaselineModal(false);
    }
  }, [baselineCompleted]);
  
  const { data: progress, isLoading } = useQuery({
    queryKey: ["/api/progress"],
  });

  const handleStartBaseline = () => {
    setShowBaselineModal(false);
    navigate("/baseline");
  };

  // If baseline not completed, show modal and block page
  if (baselineCompleted === false) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex items-center justify-center">
        <BaselineRequiredModal 
          isOpen={showBaselineModal}
          onStartBaseline={handleStartBaseline}
          onClose={() => setShowBaselineModal(false)}
        />
        <div className="text-center py-20">
          <div className="text-6xl mb-4">📊</div>
          <h2 className="text-2xl font-bold text-white mb-2">Progress Locked</h2>
          <p className="text-slate-300">Complete your baseline assessment first to track your progress.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400"></div>
      </div>
    );
  }

  // Type-safe progress data extraction with real API structure
  const progressData = progress as { 
    levels?: { 
      english?: { level: number; xp: number }; 
      math?: { level: number; xp: number } 
    };
    predictiveScores?: { 
      english: number; 
      math: number; 
      composite: number; 
      confidence: string 
    };
    chartData?: Array<{ date: string; English: number; Math: number; }>;
    projectionData?: Array<{ month: string; noStudy: number; moderate: number; daily: number; stretch: number; }>;
    baseline?: {
      english: number;
      math: number;
      composite: number;
      date: string;
    };
    velocity?: {
      daily: number;
      streak: number;
      accuracy: number;
      questionsAnswered: number;
    };
    testDate?: string;
    daysLeft?: number;
    liftSoFar?: number;
  };

  // Calculate derived values - use null/undefined to show when data is missing
  const englishLevel = progressData?.levels?.english?.level;
  const mathLevel = progressData?.levels?.math?.level;
  const predictiveScore = progressData?.predictiveScores || null;
  const baseline = progressData?.baseline?.composite || null;
  const pointsGained = progressData?.liftSoFar || 0;
  const daysLeft = progressData?.daysLeft;
  const velocity = progressData?.velocity || { daily: 0, streak: 0, accuracy: 0, questionsAnswered: 0 };
  
  // Calculate next milestone
  const currentScore = predictiveScore?.composite || null;
  const nextMilestone = currentScore ? Math.ceil(currentScore / 100) * 100 : null;
  const stretchGap = currentScore ? Math.max(0, 1600 - currentScore) : null;
  
  // Format dates
  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900">
      {/* Hero Section */}
      <div className="container mx-auto px-4 pt-8 pb-6">
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Lock In. Level Up. Keep Climbing.
          </h1>
          <p className="text-xl text-slate-300 max-w-3xl mx-auto mb-2">
            This page turns your numbers into momentum. See your baseline, your lift, and exactly where you land by test day.
          </p>
          <p className="text-lg text-slate-400">
            We plan for test day minus seven so you are ready early.
          </p>
        </div>

        {/* Your Snapshot */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-white mb-6">Your Snapshot</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold text-blue-400 mb-1" data-testid="text-baseline-score">
                  {baseline || 'N/A'}
                </div>
                <div className="text-sm text-slate-400">Baseline</div>
                <div className="text-xs text-slate-500 mt-1">
                  From your baseline on {formatDate(progressData?.baseline?.date)}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold text-emerald-400 mb-1" data-testid="text-current-total">
                  {predictiveScore?.composite ? Math.floor(predictiveScore.composite) : "Not available"}
                </div>
                <div className="text-sm text-slate-400">Today's Total</div>
                <div className="text-xs text-slate-500 mt-1">
                  {predictiveScore?.english ? `English ${Math.floor(predictiveScore.english)}` : "English: Not available"}. {predictiveScore?.math ? `Math ${Math.floor(predictiveScore.math)}` : "Math: Not available"}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold text-orange-400 mb-1" data-testid="text-lift-points">
                  +{pointsGained}
                </div>
                <div className="text-sm text-slate-400">Lift So Far</div>
                <div className="text-xs text-slate-500 mt-1">Since baseline</div>
              </CardContent>
            </Card>

            <Card className="bg-slate-800/50 border-slate-700 cursor-pointer hover:bg-slate-800/70 transition-colors">
              <CardContent className="p-4 text-center">
                <div className="text-3xl font-bold text-purple-400 mb-1" data-testid="text-days-left">
                  {daysLeft || "Set date"}
                </div>
                <div className="text-sm text-slate-400">Days Left</div>
                <div className="text-xs text-slate-500 mt-1">
                  Target: {progressData?.testDate ? formatDate(progressData.testDate) : 'Set test date'}
                </div>
                {/* Make the entire card clickable if no test date is set */}
                {!user?.satTestDate && !progressData?.testDate && (
                  <div className="mt-2">
                    <SatTestDatePrompt 
                      contextLocation="progress_page_days_left_card"
                      onSaved={(date) => {
                        // Refresh the page data after setting the date
                        window.location.reload();
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Confidence pill */}
          <div className="flex items-center justify-between">
            <Badge 
              variant={predictiveScore?.confidence === 'High' ? 'default' : predictiveScore?.confidence === 'Medium' ? 'secondary' : 'outline'}
              className={cn("text-sm font-semibold", 
                predictiveScore?.confidence === 'Low' ? 'text-white bg-red-900/50 border-red-600' : ''
              )}
            >
              Confidence: {predictiveScore?.confidence || "Unknown"}. {predictiveScore ? "Based on recent accuracy." : "Complete baseline to see scores."}
            </Badge>
            <p className="text-sm text-slate-400 italic">Score moves when you move.</p>
          </div>
        </div>

        {/* Projected Path */}
        <div className="mb-8">
          <Card className="bg-slate-800/50 border-slate-700">
            <CardContent className="p-6">
              <h3 className="text-xl font-bold text-white mb-2">How your study pace moves your score</h3>
              <p className="text-slate-300 mb-6">
                Your score grows with your study pace. Here's where you'll land if you study daily, weekly, or every few days.
              </p>
              
              {progressData?.projectionData && progressData.projectionData.length > 0 ? (
                <div className="h-80 mb-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progressData.projectionData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis 
                        dataKey="month" 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#94A3B8' }}
                      />
                      <YAxis 
                        domain={[400, 1600]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#94A3B8' }}
                        ticks={[400, 800, 1000, 1200, 1400, 1600]}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1e293b', 
                          border: '1px solid #334155',
                          borderRadius: '8px',
                          color: '#f1f5f9'
                        }}
                      />
                      <Line 
                        name="No Study"
                        type="monotone" 
                        dataKey="noStudy" 
                        stroke="#64748B" 
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                      <Line 
                        name="Practice every 3 days"
                        type="monotone" 
                        dataKey="moderate" 
                        stroke="#8B5CF6" 
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line 
                        name="Daily practice pays off"
                        type="monotone" 
                        dataKey="daily" 
                        stroke="#16A34A" 
                        strokeWidth={4}
                        strokeDasharray="0"
                        dot={false}
                        filter="drop-shadow(0 0 4px #16A34A40)"
                      />
                      <Line 
                        name="Stretch to 1600"
                        type="monotone" 
                        dataKey="stretch" 
                        stroke="#EF4444" 
                        strokeWidth={2}
                        strokeDasharray="8 4"
                        dot={false}
                      />
                      <Legend />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-48 bg-slate-700/30 rounded-xl flex items-center justify-center mb-4">
                  <div className="text-center">
                    <p className="text-slate-400 mb-4">Set your test date to unlock projections</p>
                    <SatTestDatePrompt 
                      contextLocation="progress_page_projections"
                      onSaved={(date) => {
                        // Refresh the page data after setting the date
                        window.location.reload();
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Bottom stat chips - evenly spaced */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-slate-700/50 rounded-lg p-3 text-center border border-emerald-400/30">
                  <div className="text-lg font-bold text-emerald-400">
                    {currentScore && daysLeft ? `+${Math.floor((1500 - currentScore) / Math.max(1, daysLeft / 30))}` : "N/A"}
                  </div>
                  <div className="text-xs text-emerald-300">Daily Gain Left</div>
                </div>
                <div className="bg-slate-700/50 rounded-lg p-3 text-center border border-blue-400/30">
                  <div className="text-lg font-bold text-blue-400">{nextMilestone || "N/A"}</div>
                  <div className="text-xs text-blue-300">Next Milestone</div>
                </div>
                <div className="bg-slate-700/50 rounded-lg p-3 text-center border border-red-400/30">
                  <div className="text-lg font-bold text-red-400">{stretchGap || "N/A"}</div>
                  <div className="text-xs text-red-300">Stretch Gap</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Actual Progress */}
          <Card className="bg-slate-800/50 border-slate-700">
            <CardContent className="p-6">
              <h3 className="text-xl font-bold text-white mb-2">Last 30 Days</h3>
              <p className="text-slate-300 mb-4">
                See the dots move. Blue for English. Orange for Math. Hover to see the exact day and score.
              </p>
              
              {progressData?.chartData && progressData.chartData.length >= 3 ? (
                <div className="h-64 mb-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progressData.chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis 
                        dataKey="date" 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#94A3B8' }}
                      />
                      <YAxis 
                        domain={[400, 800]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#94A3B8' }}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1e293b', 
                          border: '1px solid #334155',
                          borderRadius: '8px',
                          color: '#f1f5f9'
                        }}
                      />
                      <Line 
                        name="English"
                        type="monotone" 
                        dataKey="English" 
                        stroke="#2E6BFF" 
                        strokeWidth={3}
                        dot={{ fill: '#2E6BFF', strokeWidth: 2, r: 4 }}
                        activeDot={{ r: 6, stroke: '#2E6BFF', strokeWidth: 2, fill: '#ffffff' }}
                      />
                      <Line 
                        name="Math"
                        type="monotone" 
                        dataKey="Math" 
                        stroke="#FF7A1A" 
                        strokeWidth={3}
                        dot={{ fill: '#FF7A1A', strokeWidth: 2, r: 4 }}
                        activeDot={{ r: 6, stroke: '#FF7A1A', strokeWidth: 2, fill: '#ffffff' }}
                      />
                      <Legend />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-48 bg-slate-700/30 rounded-xl flex flex-col items-center justify-center mb-2 text-center px-4">
                  <div className="text-4xl font-bold text-slate-300 mb-2">Coming Soon</div>
                  <p className="text-slate-400">Complete 3-5 days of practice to see your progress trend</p>
                </div>
              )}
              
              <p className="text-xs text-slate-500">
                We plot from {formatDate(progressData?.chartData?.[0]?.date)} to today. The y-axis runs from 400 to 800 for clarity.
              </p>
            </CardContent>
          </Card>

          {/* Levels and Stats */}
          <div className="space-y-6">
            {/* Levels Right Now */}
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-6">
                <h3 className="text-xl font-bold text-white mb-4">Levels Right Now</h3>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-blue-400 font-semibold">English</div>
                      <div className="text-sm text-slate-400">
                        Level {englishLevel || 'N/A'}. Keep stacking accuracy to push the level.
                      </div>
                    </div>
                    <div className="text-2xl font-bold text-blue-400">{englishLevel || 'N/A'}</div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-orange-400 font-semibold">Math</div>
                      <div className="text-sm text-slate-400">
                        Level {mathLevel || 'N/A'}. Small reps. Big gains.
                      </div>
                    </div>
                    <div className="text-2xl font-bold text-orange-400">{mathLevel || 'N/A'}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Velocity and Volume */}
            <Card className="bg-slate-800/50 border-slate-700">
              <CardContent className="p-6">
                <h3 className="text-xl font-bold text-white mb-4">Velocity and Volume</h3>
                
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-emerald-400">{velocity.accuracy}%</div>
                    <div className="text-xs text-slate-400">Accuracy</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-400">{velocity.questionsAnswered}</div>
                    <div className="text-xs text-slate-400">Questions</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-purple-400">{velocity.streak}</div>
                    <div className="text-xs text-slate-400">Day Streak</div>
                  </div>
                </div>
                
                <p className="text-sm text-slate-400 text-center italic">Daily wins beat cramming.</p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Make a Run at 1600 */}
        <Card className="bg-gradient-to-r from-red-900/20 to-orange-900/20 border-red-800/30 mb-8">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-white mb-2">Make a Run at 1600</h3>
                <p className="text-slate-300 mb-2">
                  Gap to 1600: <span className="font-bold text-red-400">{stretchGap ? `${stretchGap} pts` : "Complete baseline first"}</span>
                </p>
                <p className="text-sm text-slate-400">
                  Your fastest lever is consistency plus review of misses.
                </p>
                <p className="text-sm text-slate-300 mt-2 italic">
                  Close the gap, one set at a time.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <Button 
                  onClick={() => navigate("/practice")}
                  className="bg-red-600 hover:bg-red-700"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Start Today's Practice
                </Button>
                <Button 
                  variant="outline" 
                  className="border-slate-600 text-slate-900 hover:text-white"
                  onClick={() => navigate("/review-mistakes")}
                  data-testid="button-review-mistakes"
                >
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Review Last Mistakes
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sticky CTA Strip */}
      <div className="sticky bottom-0 bg-slate-900/95 backdrop-blur border-t border-slate-700 p-4">
        <div className="container mx-auto flex items-center justify-between">
          <div>
            <p className="text-white font-semibold">Lock in a daily win.</p>
            <p className="text-sm text-slate-400">Build the streak. Grow the score.</p>
          </div>
          <div className="flex gap-3">
            <Button 
              onClick={() => navigate("/practice")}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Zap className="h-4 w-4 mr-2" />
              Start Today's Practice
            </Button>
            <Button 
              variant="outline" 
              className="border-slate-600 text-slate-900 hover:text-white"
              onClick={() => navigate("/review-mistakes")}
              data-testid="button-review-mistakes-footer"
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              Review Last Mistakes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}