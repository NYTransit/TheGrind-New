import { useQuery } from "@tanstack/react-query";
import type { ProgressResponse } from "@/types/api";

export function useBaselineCompletion() {
  const { data: progress, isLoading, error } = useQuery<ProgressResponse>({
    queryKey: ["/api/progress"],
    retry: 1,
    staleTime: 0, // Always fetch fresh data for baseline checks
  });

  // If still loading or there's an error, don't make assumptions
  if (isLoading || error) {
    return {
      baselineStatus: 'loading' as const, // Loading state
      baselineCompleted: undefined,
      baselineStarted: undefined,
      englishLevel: undefined,
      mathLevel: undefined,
      englishBaselineScore: undefined,
      mathBaselineScore: undefined,
      hasBaselineData: undefined,
      progress: undefined,
      isLoading,
      error
    };
  }

  // Check if user has completed baseline using the dedicated flag
  const baselineCompletedFlag = (progress as any)?.user?.baselineCompleted;
  
  // Fallback checks for users who completed baseline before the flag was added
  const englishLevel = progress?.levels?.english?.level;
  const mathLevel = progress?.levels?.math?.level;
  const englishBaselineScore = (progress as any)?.diagnostics?.english?.baselineScore;
  const mathBaselineScore = (progress as any)?.diagnostics?.math?.baselineScore;
  const englishDiagnosticCompleted = (progress as any)?.diagnostics?.english?.completed;
  const mathDiagnosticCompleted = (progress as any)?.diagnostics?.math?.completed;
  const hasBaselineData = (progress as any)?.baseline?.english && (progress as any)?.baseline?.math;
  
  // User has completed baseline if they have the baseline completion flag OR legacy indicators
  const baselineCompleted = Boolean(
    baselineCompletedFlag ||
    (englishDiagnosticCompleted && mathDiagnosticCompleted && englishBaselineScore && mathBaselineScore) ||
    hasBaselineData
  );
  
  // Check if user has started baseline (diagnostic progress only, not default levels)
  const baselineStarted = Boolean(
    englishBaselineScore || mathBaselineScore ||
    englishDiagnosticCompleted || mathDiagnosticCompleted
  );

  // Return explicit status for routing decisions
  let baselineStatus: 'not_started' | 'in_progress' | 'completed' | 'loading';
  if (baselineCompleted) {
    baselineStatus = 'completed';
  } else if (baselineStarted) {
    baselineStatus = 'in_progress';
  } else {
    baselineStatus = 'not_started';
  }

  return {
    baselineStatus,
    baselineCompleted,
    baselineStarted,
    englishLevel,
    mathLevel,
    englishBaselineScore,
    mathBaselineScore,
    hasBaselineData,
    progress,
    isLoading,
    error
  };
}