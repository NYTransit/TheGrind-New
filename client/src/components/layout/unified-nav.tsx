import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Home,
  CalendarCheck,
  Zap, 
  ClipboardList,
  TrendingUp,
  Trophy,
  User,
  Settings,
  CreditCard,
  HelpCircle,
  LogOut,
  ChevronDown,
  Lightbulb
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { FeedbackModal } from "@/components/FeedbackModal";

// Navigation items configuration
const NAV_ITEMS = [
  { 
    id: "home", 
    path: "/", 
    icon: Home, 
    label: "Home",
    tooltip: "Dashboard and overview"
  },
  { 
    id: "daily-drop", 
    path: "/daily", 
    icon: CalendarCheck, 
    label: "Daily Drop",
    tooltip: "Your next set of questions",
    badge: "dot" // gold dot when new drop available
  },
  { 
    id: "practice", 
    path: "/practice", 
    icon: Zap, 
    label: "Practice",
    tooltip: "Targeted or full run"
  },
  { 
    id: "baseline", 
    path: "/baseline", 
    icon: ClipboardList, 
    label: "Baseline",
    tooltip: "Your starting score"
  },
  { 
    id: "stats", 
    path: "/progress", 
    icon: TrendingUp, 
    label: "Stats",
    tooltip: "Skills and trends"
  },
  { 
    id: "leaderboard", 
    path: "/friends", 
    icon: Trophy, 
    label: "Leaderboard",
    tooltip: "See where you rank",
    badge: "numeric" // numeric badge for rank
  },
  { 
    id: "profile", 
    path: "/settings", 
    icon: User, 
    label: "Profile",
    tooltip: "Account and settings",
    badge: "dot" // dot for unread items
  }
];

interface UnifiedNavProps {
  className?: string;
  mobile?: boolean;
}

export default function UnifiedNav({ className, mobile = false }: UnifiedNavProps) {
  const [location, setLocation] = useLocation();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [screenWidth, setScreenWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1024);
  const { user } = useAuth();

  // Fetch real ranking data for friends scope (default)
  const { data: rankings } = useQuery({
    queryKey: ["/api/rankings", "friends"],
    queryFn: () => fetch("/api/rankings/friends").then(res => res.json()),
    enabled: !!user, // Only fetch if user is authenticated
  });

  // Get user data from context - using fallback values for missing properties
  const userLevel = (user as any)?.level || 1;
  const userXP = (user as any)?.xp || 0;
  const xpToNextLevel = 1000;
  
  // Get real rank from API data
  const currentUserRank = rankings?.find((entry: any) => entry.isCurrentUser);
  const userRank = currentUserRank?.rank || null; // Use real rank or null if not available
  
  const hasNewDailyDrop = true; // Replace with real check
  const hasUnreadProfile = false; // Replace with real check

  useEffect(() => {
    const handleResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const shouldShowLabels = screenWidth >= 340;
  const xpProgress = (userXP / xpToNextLevel) * 100;

  const isActive = (path: string) => {
    if (path === "/daily" && location === "/daily-drop") return true;
    if (path === "/friends" && (location === "/friends" || location === "/rank")) return true;
    return location === path;
  };

  const handleNavClick = (item: typeof NAV_ITEMS[0]) => {
    // Analytics event
    if (typeof window !== 'undefined' && (window as any).gtag) {
      (window as any).gtag('event', 'nav_click', {
        item: item.id,
        source: 'top_nav',
        is_mobile: mobile,
        user_state: user?.subscriptionStatus || 'free'
      });
    }

    if (item.id === 'profile') {
      setShowProfileMenu(!showProfileMenu);
    } else {
      setLocation(item.path);
      setShowProfileMenu(false);
    }
  };

  const handleProfileMenuClick = (action: string) => {
    setShowProfileMenu(false);
    switch (action) {
      case 'settings':
        setLocation('/settings');
        break;
      case 'account':
        setLocation('/edit-profile');
        break;
      case 'billing':
        setLocation('/billing');
        break;
      case 'help':
        setLocation('/contact-support');
        break;
      case 'logout':
        // Handle logout
        window.location.href = '/api/auth/logout';
        break;
    }
  };

  const renderBadge = (item: typeof NAV_ITEMS[0]) => {
    if (item.id === 'daily-drop' && hasNewDailyDrop && item.badge === 'dot') {
      return <div className="absolute -top-1 -right-1 w-2 h-2 bg-yellow-500 rounded-full" />;
    }
    if (item.id === 'leaderboard' && item.badge === 'numeric' && userRank) {
      const displayRank = userRank > 99 ? '99+' : userRank.toString();
      return (
        <Badge className="absolute -top-2 -right-2 h-5 min-w-[20px] text-xs bg-primary text-white border-0 px-1">
          {displayRank}
        </Badge>
      );
    }
    if (item.id === 'profile' && hasUnreadProfile && item.badge === 'dot') {
      return <div className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full" />;
    }
    return null;
  };

  if (mobile) {
    // Mobile: sticky bottom nav
    return (
      <TooltipProvider>
        <nav className={cn(
          "fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 z-50",
          className
        )}>
          {/* XP Progress Bar */}
          {user && userLevel < 100 && (
            <div className="w-full h-0.5 bg-gray-200 dark:bg-gray-700">
              <div 
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${xpProgress}%` }}
              />
            </div>
          )}
          
          <div className="flex items-center justify-around px-2 py-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              
              return (
                <div key={item.id} className="relative">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleNavClick(item)}
                        className={cn(
                          "flex flex-col items-center space-y-1 py-2 px-2 min-w-[44px] h-auto transition-all duration-120 ease-out hover:scale-105 focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:outline-none",
                          active 
                            ? "text-primary" 
                            : "text-gray-400 dark:text-gray-500 opacity-70 hover:opacity-100"
                        )}
                        aria-current={active ? "page" : undefined}
                        data-testid={`nav-${item.id}`}
                      >
                        <div className="relative">
                          <Icon size={28} />
                          {renderBadge(item)}
                        </div>
                        {shouldShowLabels && (
                          <span className={cn(
                            "text-sm font-bold truncate",
                            active ? "text-primary" : "text-gray-600 dark:text-gray-400 opacity-70"
                          )}>{item.label}</span>
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      <p>{item.tooltip}</p>
                    </TooltipContent>
                  </Tooltip>

                  {/* Active underline - removed to fix double line issue */}

                  {/* Profile menu for mobile */}
                  {item.id === 'profile' && showProfileMenu && (
                    <div className="absolute bottom-full right-0 mb-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 min-w-[160px]">
                      <button
                        onClick={() => handleProfileMenuClick('settings')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <Settings size={16} className="mr-2" />
                        Settings
                      </button>
                      <button
                        onClick={() => handleProfileMenuClick('account')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <User size={16} className="mr-2" />
                        Account
                      </button>
                      <button
                        onClick={() => handleProfileMenuClick('billing')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <CreditCard size={16} className="mr-2" />
                        Billing
                      </button>
                      <button
                        onClick={() => handleProfileMenuClick('help')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <HelpCircle size={16} className="mr-2" />
                        Help
                      </button>
                      <hr className="my-2 border-gray-200 dark:border-gray-600" />
                      <button
                        onClick={() => handleProfileMenuClick('logout')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center text-red-600"
                      >
                        <LogOut size={16} className="mr-2" />
                        Log out
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            
            {/* Feedback Button for Mobile */}
            <div className="relative">
              <FeedbackModal>
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex flex-col items-center space-y-1 py-2 px-2 min-w-[44px] h-auto text-gray-400 dark:text-gray-500 opacity-70 hover:opacity-100"
                  data-testid="button-feedback-mobile"
                >
                  <Lightbulb size={20} />
                  {shouldShowLabels && (
                    <span className="text-xs font-medium truncate">Idea</span>
                  )}
                </Button>
              </FeedbackModal>
            </div>
          </div>
        </nav>
      </TooltipProvider>
    );
  }

  // Desktop: horizontal bar
  return (
    <TooltipProvider>
      <nav className={cn(
        "bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-50",
        className
      )}>
        {/* XP Progress Bar */}
        {user && userLevel < 100 && (
          <div className="w-full h-0.5 bg-gray-200 dark:bg-gray-700">
            <div 
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
        )}
        
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-center space-x-8 py-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              
              return (
                <div key={item.id} className="relative">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        onClick={() => handleNavClick(item)}
                        className={cn(
                          "flex items-center space-x-2 px-4 py-2 transition-all duration-120 ease-out hover:scale-105",
                          active 
                            ? "text-primary" 
                            : "text-gray-600 dark:text-gray-400 opacity-70 hover:opacity-100"
                        )}
                        data-testid={`nav-${item.id}`}
                      >
                        <div className="relative">
                          <Icon size={28} />
                          {renderBadge(item)}
                        </div>
                        <span className="font-bold text-base">{item.label}</span>
                        {item.id === 'profile' && (
                          <ChevronDown size={16} className={cn(
                            "transition-transform duration-200",
                            showProfileMenu && "rotate-180"
                          )} />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{item.tooltip}</p>
                    </TooltipContent>
                  </Tooltip>

                  {/* Active underline - removed to fix double line issue */}

                  {/* Profile dropdown for desktop */}
                  {item.id === 'profile' && showProfileMenu && (
                    <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 min-w-[180px]">
                      <button
                        onClick={() => handleProfileMenuClick('settings')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <Settings size={16} className="mr-3" />
                        Settings
                      </button>
                      <button
                        onClick={() => handleProfileMenuClick('account')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <User size={16} className="mr-3" />
                        Account
                      </button>
                      <button
                        onClick={() => handleProfileMenuClick('billing')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <CreditCard size={16} className="mr-3" />
                        Billing
                      </button>
                      <button
                        onClick={() => handleProfileMenuClick('help')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center"
                      >
                        <HelpCircle size={16} className="mr-3" />
                        Help
                      </button>
                      <hr className="my-2 border-gray-200 dark:border-gray-600" />
                      <button
                        onClick={() => handleProfileMenuClick('logout')}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center text-red-600"
                      >
                        <LogOut size={16} className="mr-3" />
                        Log out
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            
            {/* Feedback Button */}
            <FeedbackModal>
              <Button
                variant="outline"
                size="sm"
                className="flex items-center space-x-2 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                data-testid="button-feedback"
              >
                <Lightbulb size={16} />
                <span className="font-medium text-sm">Got an Idea?</span>
              </Button>
            </FeedbackModal>
          </div>
        </div>
      </nav>
    </TooltipProvider>
  );
}