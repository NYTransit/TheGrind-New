import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { 
  Mail, 
  Download, 
  TrendingUp, 
  Calendar,
  Clock,
  Award,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import LevelProgress from "@/components/progress/level-progress";
import { useAuth } from "@/hooks/useAuth";

export default function Parent() {
  const { user } = useAuth();
  
  const { data: parentDashboard, isLoading } = useQuery({
    queryKey: ["/api/parent/dashboard"],
  });

  if (isLoading) {
    return (
      <div className="p-4 flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const student = parentDashboard?.student || {};
  const stats = parentDashboard?.stats || {};
  const predictiveScore = parentDashboard?.predictiveScore || { english: 500, math: 500, composite: 1000 };
  const levels = parentDashboard?.levels || [];

  const englishLevel = levels.find((l: any) => l.track === "english") || { level: 1, xp: 0 };
  const mathLevel = levels.find((l: any) => l.track === "math") || { level: 1, xp: 0 };

  // Mock data for demonstration
  const weekDays = [
    { day: "Mon", completed: true },
    { day: "Tue", completed: true },
    { day: "Wed", completed: false, partial: 3 },
    { day: "Thu", completed: false },
    { day: "Fri", completed: false },
    { day: "Sat", completed: false },
    { day: "Sun", completed: false },
  ];

  const focusAreas = [
    { skill: "Math: Geometry", accuracy: 45, status: "needs-work", questions: 20 },
    { skill: "English: Grammar & Usage", accuracy: 62, status: "improving", questions: 18 },
    { skill: "English: Reading Comprehension", accuracy: 84, status: "strong", questions: 25 },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "needs-work": return "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-600";
      case "improving": return "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-600";
      case "strong": return "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-600";
      default: return "bg-gray-50 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-600";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "needs-work": return "Needs Work";
      case "improving": return "Improving";
      case "strong": return "Strong";
      default: return "Unknown";
    }
  };

  return (
    <div className="p-4 space-y-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Parent Dashboard</h2>
        <p className="text-gray-600 dark:text-gray-400">
          A clear view of progress, focus areas, and timeline to the test date
        </p>
      </div>

      {/* Student Overview */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <Avatar className="w-12 h-12">
                <AvatarFallback className="bg-gradient-to-r from-primary to-secondary text-white font-semibold">
                  {user?.firstName?.charAt(0) || "S"}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white" data-testid="text-student-name">
                  {student.fullName || `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || "Student"}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {user?.grade || "11th Grade"} • Lincoln High School
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600 dark:text-gray-400">SAT Date</p>
              <p className="font-semibold text-gray-900 dark:text-white">May 4, 2024</p>
              <p className="text-xs text-accent font-medium" data-testid="text-days-remaining">
                47 days remaining
              </p>
            </div>
          </div>
          
          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-3 bg-gray-50 dark:bg-gray-700 rounded-xl">
              <div className="text-lg font-bold text-gray-900 dark:text-white" data-testid="text-streak">
                {stats.streak || 7}
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Day Streak</div>
            </div>
            <div className="text-center p-3 bg-gray-50 dark:bg-gray-700 rounded-xl">
              <div className="text-lg font-bold text-gray-900 dark:text-white" data-testid="text-total-questions">
                {stats.totalQuestions || 342}
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Questions Answered</div>
            </div>
            <div className="text-center p-3 bg-gray-50 dark:bg-gray-700 rounded-xl">
              <div className="text-lg font-bold text-gray-900 dark:text-white" data-testid="text-avg-accuracy">
                {stats.avgAccuracy || 78}%
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Avg Accuracy</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Score Prediction */}
      <div className="bg-gradient-to-r from-primary to-secondary rounded-2xl p-6 text-white">
        <h3 className="text-xl font-bold mb-4">Predicted SAT Score</h3>
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="text-center">
            <div className="text-3xl font-bold" data-testid="text-predicted-english-parent">
              {Math.floor(predictiveScore.english)}
            </div>
            <div className="text-sm opacity-75">English</div>
            <div className="text-xs opacity-60">Range: 650-690</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold" data-testid="text-predicted-math-parent">
              {Math.floor(predictiveScore.math)}
            </div>
            <div className="text-sm opacity-75">Math</div>
            <div className="text-xs opacity-60">Range: 630-670</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold" data-testid="text-predicted-total-parent">
              {Math.floor(predictiveScore.composite)}
            </div>
            <div className="text-sm opacity-75">Total</div>
            <div className="text-xs opacity-60">Range: 1280-1360</div>
          </div>
        </div>
        
        <div className="bg-white/10 rounded-xl p-3">
          <div className="flex items-center justify-between text-sm">
            <span>Confidence Level: High</span>
            <span>Based on 30 days of practice</span>
          </div>
        </div>
      </div>

      {/* Level Progress Comparison */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Level Progress</h3>
          
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-gray-900 dark:text-white">English</span>
                <div className="text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Baseline: L5</span>
                  <span className="mx-2">→</span>
                  <span className="font-semibold text-primary">Current: L{englishLevel.level}</span>
                </div>
              </div>
              <LevelProgress
                track="english"
                currentLevel={englishLevel.level}
                xp={englishLevel.xp}
              />
              <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                +{englishLevel.level - 5} levels in 4 weeks
              </div>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-gray-900 dark:text-white">Math</span>
                <div className="text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Baseline: L4</span>
                  <span className="mx-2">→</span>
                  <span className="font-semibold text-secondary">Current: L{mathLevel.level}</span>
                </div>
              </div>
              <LevelProgress
                track="math"
                currentLevel={mathLevel.level}
                xp={mathLevel.xp}
              />
              <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                +{mathLevel.level - 4} levels in 4 weeks
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Weekly Activity */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">This Week's Activity</h3>
          
          <div className="grid grid-cols-7 gap-2 mb-4">
            {weekDays.map((day, index) => (
              <div key={day.day} className="text-center" data-testid={`day-${day.day.toLowerCase()}`}>
                <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">{day.day}</div>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center mx-auto ${
                  day.completed 
                    ? "bg-secondary" 
                    : day.partial 
                    ? "bg-accent" 
                    : "bg-gray-200 dark:bg-gray-600"
                }`}>
                  {day.completed ? (
                    <CheckCircle className="text-white" size={16} />
                  ) : day.partial ? (
                    <span className="text-white text-xs font-bold">{day.partial}</span>
                  ) : (
                    <span className="text-gray-400 text-xs">–</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600 dark:text-gray-400">Completion Rate</span>
            <span className="font-semibold text-gray-900 dark:text-white" data-testid="text-completion-rate">
              43% (3/7 days)
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Focus Areas */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Areas Needing Focus</h3>
          
          <div className="space-y-3">
            {focusAreas.map((area, index) => (
              <div
                key={index}
                className={`flex items-center justify-between p-3 border rounded-xl ${getStatusColor(area.status)}`}
                data-testid={`focus-area-${index}`}
              >
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{area.skill}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {area.accuracy}% accuracy over {area.questions} questions
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">{getStatusText(area.status)}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Actions</h3>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-600 rounded-xl">
              <div className="flex items-center space-x-3">
                <Mail className="text-primary" size={20} />
                <span className="font-medium text-gray-900 dark:text-white">Weekly Email Summary</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-sm text-secondary">Enabled</span>
                <Switch defaultChecked data-testid="switch-email-summary" />
              </div>
            </div>
            
            <Button
              variant="outline"
              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-700"
              data-testid="button-export-report"
            >
              <div className="flex items-center space-x-3">
                <Download className="text-primary" size={20} />
                <span className="font-medium">Export Progress Report</span>
              </div>
              <div className="text-gray-400">
                →
              </div>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
