import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { 
  Home, 
  Brain, 
  CalendarDays, 
  Dumbbell, 
  TrendingUp, 
  Users, 
  Trophy, 
  Bus, 
  Settings,
  Check
} from "lucide-react";
import { useBaselineCompletion } from "@/hooks/useBaselineCompletion";

const NAV_ITEMS = [
  { id: "home", path: "/", icon: Home, label: "Home" },
  { id: "baseline", path: "/baseline", icon: Brain, label: "Baseline" },
  { id: "daily", path: "/daily", icon: CalendarDays, label: "Daily" },
  { id: "practice", path: "/practice", icon: Dumbbell, label: "Practice" },
  { id: "progress", path: "/progress", icon: TrendingUp, label: "Progress" },
  { id: "friends", path: "/friends", icon: Users, label: "Friends" },
  { id: "rank", path: "/rank", icon: Trophy, label: "Rank" },
  { id: "parent", path: "/parent", icon: Bus, label: "Parent" },
  { id: "settings", path: "/settings", icon: Settings, label: "Settings" },
];

export default function BottomNav() {
  const [location, setLocation] = useLocation();
  const { baselineCompleted } = useBaselineCompletion();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 px-2 py-2 z-50">
      <div className="flex items-center justify-around max-w-full overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.path;
          const isBaseline = item.id === "baseline";
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              onClick={() => setLocation(item.path)}
              className={`flex flex-col items-center space-y-1 py-2 px-2 min-w-0 flex-shrink-0 h-auto relative ${
                isActive 
                  ? "text-primary bg-primary/10" 
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
              data-testid={`nav-${item.id}`}
            >
              <div className="relative">
                <Icon size={18} />
                {isBaseline && (
                  <>
                    {baselineCompleted ? (
                      <div className="absolute -top-1 -right-1 bg-green-500 rounded-full w-4 h-4 flex items-center justify-center">
                        <Check size={10} className="text-white" />
                      </div>
                    ) : (
                      <div className="absolute -inset-1 border-2 border-green-500 rounded-full"></div>
                    )}
                  </>
                )}
              </div>
              <span className="text-[10px] font-medium truncate">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
