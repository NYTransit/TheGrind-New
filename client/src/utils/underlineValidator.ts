/**
 * Advanced underline boundary validation for SAT grammar questions
 * Ensures underlined portions create grammatically correct substitutions
 */

interface UnderlineAnalysis {
  originalText: string;
  underlinedPortion: string;
  answerChoices: string[];
  validSubstitutions: number;
  invalidSubstitutions: string[];
  grammarIssues: string[];
  recommendations: string[];
  confidence: number;
}

interface PhraseBoundaryRule {
  pattern: RegExp;
  description: string;
  suggestedExtension: (match: RegExpMatchArray, afterText: string) => string | null;
}

/**
 * Comprehensive phrase boundary rules for common SAT grammar patterns
 */
const PHRASE_BOUNDARY_RULES: PhraseBoundaryRule[] = [
  {
    pattern: /\b(has|have)\s+the\s+(responsibility|obligation|duty)$/,
    description: "Incomplete responsibility phrase",
    suggestedExtension: (match, after) => {
      const ofMatch = after.match(/^\s+of\s+(\w+ing)(?:\s+[\w\s]+)?/);
      return ofMatch ? ` of ${ofMatch[1]}` : null;
    }
  },
  {
    pattern: /\b(is|are|was|were)\s+responsible$/,
    description: "Incomplete responsible phrase", 
    suggestedExtension: (match, after) => {
      const forMatch = after.match(/^\s+for\s+(\w+ing)(?:\s+[\w\s]+)?/);
      return forMatch ? ` for ${forMatch[1]}` : null;
    }
  },
  {
    pattern: /\b(has|have)\s+the\s+(ability|capacity|power)$/,
    description: "Incomplete ability phrase",
    suggestedExtension: (match, after) => {
      const toMatch = after.match(/^\s+to\s+(\w+)(?:\s+[\w\s]+)?/);
      return toMatch ? ` to ${toMatch[1]}` : null;
    }
  },
  {
    pattern: /\bin\s+order$/,
    description: "Incomplete 'in order' phrase",
    suggestedExtension: (match, after) => {
      const toMatch = after.match(/^\s+to\s+(\w+)(?:\s+[\w\s]+)?/);
      return toMatch ? ` to ${toMatch[1]}` : null;
    }
  },
  {
    pattern: /\b(should|could|would|might|may)\s+(be|have)$/,
    description: "Incomplete modal phrase",
    suggestedExtension: (match, after) => {
      const ableMatch = after.match(/^\s+(able\s+to|required\s+to|expected\s+to)\s+(\w+)/);
      return ableMatch ? ` ${ableMatch[1]} ${ableMatch[2]}` : null;
    }
  },
  {
    pattern: /\b\w+ing$/,
    description: "Gerund potentially missing object",
    suggestedExtension: (match, after) => {
      const withMatch = after.match(/^\s+(\w+(?:\s+\w+)*)\s+with/);
      return withMatch ? ` ${withMatch[1]} with` : null;
    }
  }
];

/**
 * Analyzes underlined text and provides recommendations for proper phrase boundaries
 */
export function analyzeUnderlineBoundaries(
  fullText: string, 
  answerChoices: string[]
): UnderlineAnalysis {
  // Extract underlined portion
  const underlineMatch = fullText.match(/_([^_]+)_/);
  if (!underlineMatch) {
    throw new Error("No underlined text found");
  }
  
  const underlinedPortion = underlineMatch[1];
  const beforeText = fullText.substring(0, underlineMatch.index!);
  const afterText = fullText.substring(underlineMatch.index! + underlineMatch[0].length);
  
  // Test each answer choice
  const substitutionResults = answerChoices.map(choice => {
    const substituted = beforeText + choice + afterText;
    const isValid = validateGrammaticalStructure(substituted);
    return {
      choice,
      substituted,
      isValid,
      issues: isValid ? [] : detectGrammarIssues(substituted, choice)
    };
  });
  
  const validSubstitutions = substitutionResults.filter(r => r.isValid).length;
  const invalidSubstitutions = substitutionResults
    .filter(r => !r.isValid)
    .map(r => `"${r.choice}" -> ${r.issues.join(', ')}`);
  
  // Analyze phrase boundary issues
  const recommendations: string[] = [];
  const grammarIssues: string[] = [];
  
  // Check against phrase boundary rules
  for (const rule of PHRASE_BOUNDARY_RULES) {
    if (rule.pattern.test(underlinedPortion)) {
      const extension = rule.suggestedExtension(underlineMatch, afterText);
      if (extension) {
        recommendations.push(
          `${rule.description}: Consider extending underline to include "${underlinedPortion}${extension}"`
        );
      }
    }
  }
  
  // Additional analysis for specific issues
  if (validSubstitutions === 0) {
    grammarIssues.push("No answer choices create grammatically correct sentences");
    recommendations.push("Extend underline to include complete phrase boundary");
    
    // Check for common trailing words that indicate incomplete phrases
    if (afterText.match(/^\s+(of|for|to|with|by)\s/)) {
      const preposition = afterText.match(/^\s+(of|for|to|with|by)/)?.[1];
      recommendations.push(`Underline appears to end before "${preposition}" phrase - consider including it`);
    }
  } else if (validSubstitutions < answerChoices.length * 0.7) {
    grammarIssues.push(`Only ${validSubstitutions}/${answerChoices.length} choices work grammatically`);
  }
  
  // Calculate confidence score
  const confidence = validSubstitutions / answerChoices.length;
  
  return {
    originalText: fullText,
    underlinedPortion,
    answerChoices,
    validSubstitutions,
    invalidSubstitutions,
    grammarIssues,
    recommendations,
    confidence
  };
}

/**
 * Validates the grammatical structure of a sentence after substitution
 */
function validateGrammaticalStructure(sentence: string): boolean {
  const cleaned = sentence.replace(/\s+/g, ' ').trim();
  
  // Check for double prepositions
  if (cleaned.match(/\b\w+\s+(of|for|to|with)\s+\1\s/)) {
    return false;
  }
  
  // Check for verb + preposition + gerund conflicts
  if (cleaned.match(/\b(ensures?|provides?|makes?|gives?)\s+(of|for)\s+\w+ing\b/)) {
    return false;
  }
  
  // Check for double infinitives
  if (cleaned.match(/\bto\s+to\s+\w+/)) {
    return false;
  }
  
  // Check for incomplete prepositional phrases
  if (cleaned.match(/\b(responsible|capable|aware|guilty)\s+\w+ing\b/) &&
      !cleaned.match(/\b(responsible|capable|aware|guilty)\s+(for|of)\s+\w+ing\b/)) {
    return false;
  }
  
  // Check for modal verb stacking
  if (cleaned.match(/\b(can|could|should|would|might|may)\s+(can|could|should|would|might|may)\b/)) {
    return false;
  }
  
  return true;
}

/**
 * Detects specific grammar issues in substituted text
 */
function detectGrammarIssues(sentence: string, choice: string): string[] {
  const issues: string[] = [];
  const cleaned = sentence.replace(/\s+/g, ' ').trim();
  
  if (cleaned.match(/\b\w+\s+(of|for|to|with)\s+\1\s/)) {
    issues.push("doubled preposition");
  }
  
  if (cleaned.match(/\b(ensures?|provides?|makes?|gives?)\s+(of|for)\s+\w+ing\b/)) {
    issues.push("incorrect verb-preposition combination");
  }
  
  if (cleaned.match(/\bto\s+to\s+\w+/)) {
    issues.push("doubled infinitive marker");
  }
  
  if (cleaned.match(/\b(responsible|capable|aware|guilty)\s+\w+ing\b/) &&
      !cleaned.match(/\b(responsible|capable|aware|guilty)\s+(for|of)\s+\w+ing\b/)) {
    issues.push("missing required preposition");
  }
  
  if (cleaned.match(/\b(can|could|should|would|might|may)\s+(can|could|should|would|might|may)\b/)) {
    issues.push("modal verb stacking");
  }
  
  return issues.length ? issues : ["general grammatical error"];
}

/**
 * Generates a corrected version of the underlined text with proper boundaries
 */
export function suggestCorrectedUnderline(analysis: UnderlineAnalysis): string | null {
  if (analysis.confidence >= 0.7) {
    return null; // Current underline is acceptable
  }
  
  // Try to apply the most relevant phrase boundary rule
  for (const rule of PHRASE_BOUNDARY_RULES) {
    if (rule.pattern.test(analysis.underlinedPortion)) {
      const afterText = analysis.originalText.split('_')[2] || '';
      const extension = rule.suggestedExtension([analysis.underlinedPortion], afterText);
      if (extension) {
        return analysis.underlinedPortion + extension;
      }
    }
  }
  
  return null;
}