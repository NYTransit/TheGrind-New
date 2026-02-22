/**
 * Utilities for detecting and validating duplicate passages in SAT questions
 */

export interface PassageAnalysis {
  hasDuplicatePassages: boolean;
  passageCount: number;
  duplicateIndicators: string[];
  suggestions: string[];
}

/**
 * Detects potential duplicate passages using heuristic analysis
 * @param questionText The full question text to analyze
 * @param passage The passage content (if any)
 * @returns Analysis results indicating if duplicates are likely present
 */
export function detectDuplicatePassageHeuristics(
  questionText: string, 
  passage?: string
): PassageAnalysis {
  const text = `${questionText} ${passage || ''}`.toLowerCase();
  const duplicateIndicators: string[] = [];
  const suggestions: string[] = [];
  
  // Check for multiple passage markers
  const passageMarkers = [
    'passage 1',
    'passage 2', 
    'passage a',
    'passage b',
    'the first passage',
    'the second passage',
    'in passage',
    'both passages'
  ];
  
  const foundMarkers = passageMarkers.filter(marker => text.includes(marker));
  const passageCount = foundMarkers.length;
  
  if (foundMarkers.length > 1) {
    duplicateIndicators.push('Multiple passage references detected');
    suggestions.push('Consider splitting into separate questions or consolidating passages');
  }
  
  // Check for duplicate content patterns
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
  const duplicateSentences = sentences.filter((sentence, index) => 
    sentences.indexOf(sentence) !== index
  );
  
  if (duplicateSentences.length > 0) {
    duplicateIndicators.push('Duplicate sentence content found');
    suggestions.push('Remove redundant text and consolidate similar content');
  }
  
  // Check for repeated question stems
  const questionStems = text.match(/which of the following|what is|how does|why does/g) || [];
  if (questionStems.length > 1) {
    duplicateIndicators.push('Multiple question stems detected');
    suggestions.push('Ensure only one clear question is being asked');
  }
  
  const hasDuplicatePassages = duplicateIndicators.length > 0;
  
  return {
    hasDuplicatePassages,
    passageCount: Math.max(passageCount, 1),
    duplicateIndicators,
    suggestions
  };
}

/**
 * Validates if passages contain duplicate content and provides recommendations
 * @param passages Array of passage texts to validate
 * @returns Validation results with specific recommendations
 */
export function validateDuplicatePassages(passages: string[]): {
  isValid: boolean;
  duplicateCount: number;
  recommendations: string[];
} {
  const recommendations: string[] = [];
  let duplicateCount = 0;
  
  if (passages.length <= 1) {
    return {
      isValid: true,
      duplicateCount: 0,
      recommendations: []
    };
  }
  
  // Check for exact duplicates
  const uniquePassages = new Set(passages.map(p => p.trim().toLowerCase()));
  duplicateCount = passages.length - uniquePassages.size;
  
  if (duplicateCount > 0) {
    recommendations.push(`Remove ${duplicateCount} duplicate passage(s)`);
  }
  
  // Check for similar content (>80% similarity)
  for (let i = 0; i < passages.length; i++) {
    for (let j = i + 1; j < passages.length; j++) {
      const similarity = calculateSimilarity(passages[i], passages[j]);
      if (similarity > 0.8) {
        recommendations.push(`Passages ${i + 1} and ${j + 1} are highly similar (${Math.round(similarity * 100)}%)`);
      }
    }
  }
  
  // Check passage length consistency
  const lengths = passages.map(p => p.length);
  const avgLength = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const outliers = lengths.filter(len => Math.abs(len - avgLength) > avgLength * 0.5);
  
  if (outliers.length > 0) {
    recommendations.push('Consider balancing passage lengths for consistency');
  }
  
  const isValid = duplicateCount === 0 && recommendations.length === 0;
  
  return {
    isValid,
    duplicateCount,
    recommendations
  };
}

/**
 * Simple similarity calculation using character overlap
 */
function calculateSimilarity(text1: string, text2: string): number {
  const str1 = text1.toLowerCase().replace(/\s+/g, '');
  const str2 = text2.toLowerCase().replace(/\s+/g, '');
  
  if (str1.length === 0 && str2.length === 0) return 1;
  if (str1.length === 0 || str2.length === 0) return 0;
  
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  
  let matches = 0;
  for (let i = 0; i < shorter.length; i++) {
    if (longer.includes(shorter[i])) {
      matches++;
    }
  }
  
  return matches / longer.length;
}