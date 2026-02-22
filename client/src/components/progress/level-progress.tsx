import { Progress } from "@/components/ui/progress";
import { LEVEL_SCORE_MAPPING } from "@/lib/constants";

interface LevelProgressProps {
  track: "english" | "math";
  currentLevel: number;
  xp: number;
  className?: string;
}

export default function LevelProgress({ track, currentLevel, xp, className = "" }: LevelProgressProps) {
  const maxLevel = 12;
  const progressPercentage = (currentLevel / maxLevel) * 100;
  
  const scoreRange = LEVEL_SCORE_MAPPING[currentLevel as keyof typeof LEVEL_SCORE_MAPPING] || { min: 400, max: 800 };
  
  const getTrackColor = (track: string) => {
    return track === "english" ? "bg-primary" : "bg-secondary";
  };

  const getTrackTextColor = (track: string) => {
    return track === "english" ? "text-primary" : "text-secondary";
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium text-gray-900 dark:text-white capitalize">
          {track}
        </span>
        <span className={`text-sm font-semibold ${getTrackTextColor(track)}`} data-testid={`text-level-${track}`}>
          Level {currentLevel}
        </span>
      </div>
      
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 mb-2">
        <div 
          className={`h-3 rounded-full transition-all duration-300 ${getTrackColor(track)}`}
          style={{ width: `${progressPercentage}%` }}
        />
      </div>
      
      <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
        <span>L1</span>
        <span className="font-medium">
          {scoreRange.min}-{scoreRange.max} pts
        </span>
        <span>L12</span>
      </div>
      
      <div className="text-xs text-gray-500 dark:text-gray-500 mt-1">
        {xp} XP
      </div>
    </div>
  );
}
