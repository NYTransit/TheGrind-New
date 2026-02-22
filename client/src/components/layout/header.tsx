import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  Flame, 
  Star, 
  Clock,
  Home,
  FileText,
  Calendar,
  Dumbbell,
  TrendingUp,
  Users,
  Trophy,
  Settings
} from "lucide-react";
// Logo removed during cleanup - using placeholder
const logoImage = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%236366f1'/%3E%3Ctext x='32' y='40' text-anchor='middle' fill='white' font-size='24' font-weight='bold'%3ETG%3C/text%3E%3C/svg%3E";

export default function Header() {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  
  const { data: progress } = useQuery({
    queryKey: ["/api/progress"],
  });

  const { data: satDateInfo } = useQuery({
    queryKey: ["/api/user/sat-date"],
    enabled: !!user?.satDateId,
  });

  // Type-safe data extraction with proper defaults
  const progressData = progress as { streak?: number; levels?: Record<string, { xp: number }> } | undefined;
  const streak = progressData?.streak || 0;
  const totalXP = Object.values(progressData?.levels || {}).reduce((sum: number, level) => sum + (level.xp || 0), 0);
  
  // Calculate days until SAT from actual selected date
  const satData = satDateInfo as { testDate?: string } | undefined;
  const daysUntilSat = satData?.testDate ? 
    Math.ceil((new Date(satData.testDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 
    null;

  const navItems = [
    { path: "/", icon: Home, label: "Home" },
    { path: "/baseline", icon: FileText, label: "Baseline" },
    { path: "/daily", icon: Calendar, label: "Daily" },
    { path: "/practice", icon: Dumbbell, label: "Practice" },
    { path: "/progress", icon: TrendingUp, label: "Progress" },
    { path: "/friends", icon: Users, label: "Friends" },
    { path: "/rank", icon: Trophy, label: "Rank" },
    { path: "/settings", icon: Settings, label: "Settings" },
  ];

  const isActive = (path: string) => {
    if (path === "/" && (location === "/" || location === "/home")) return true;
    return location === path;
  };

  return (
    <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 sticky top-0 z-50">
      {/* Compact Header with Logo and Stats */}
      <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg overflow-hidden">
              <img 
                src="/square-logo.png" 
                alt="The Grind Logo" 
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 dark:text-white">The Grind</h1>
            </div>
          </div>
          
          {/* Compact Stats */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-1 bg-accent/10 px-2 py-1 rounded-full">
              <Flame className="text-accent" size={14} />
              <span className="text-xs font-semibold text-accent" data-testid="text-streak">
                {streak}
              </span>
            </div>
            <div className="flex items-center space-x-1 bg-primary/10 px-2 py-1 rounded-full">
              <Star className="text-primary" size={14} />
              <span className="text-xs font-semibold text-primary" data-testid="text-xp">
                {totalXP}
              </span>
            </div>
            {daysUntilSat && (
              <div className="flex items-center space-x-1 text-xs text-gray-600 dark:text-gray-400">
                <Clock size={12} />
                <span className="font-semibold" data-testid="text-sat-countdown">
                  {daysUntilSat}d
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Navigation Bar */}
      <nav className="px-2 py-1">
        <div className="flex items-center justify-between max-w-full mx-auto overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            
            return (
              <button
                key={item.path}
                onClick={() => setLocation(item.path)}
                className={`flex flex-col items-center space-y-0.5 p-1.5 rounded-lg transition-colors min-w-0 ${
                  active
                    ? "text-primary bg-primary/10"
                    : "text-gray-600 dark:text-gray-400 hover:text-primary hover:bg-primary/5"
                }`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon size={16} />
                <span className="text-xs font-medium truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
