/**
 * Client-side utility for checking question alignment
 * Provides basic keyword overlap checks before submitting to server
 */

interface QuestionData {
  passage?: string;
  questionStem: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  choiceD: string;
}

/**
 * Quick client-side alignment check using keyword overlap
 */
export function quickAlignmentCheck(questionData: QuestionData): {
  keywordOverlap: number;
  warning: string | null;
  recommendation: string | null;
} {
  if (!questionData.passage) {
    return { keywordOverlap: 1.0, warning: null, recommendation: null };
  }
  
  // Extract meaningful keywords (exclude common words)
  const commonWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those',
    'what', 'which', 'who', 'when', 'where', 'why', 'how', 'not', 'no', 'yes'
  ]);
  
  const extractKeywords = (text: string): Set<string> => {
    return new Set(
      text.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 3 && !commonWords.has(word))
    );
  };
  
  const passageKeywords = extractKeywords(questionData.passage);
  const questionText = [
    questionData.questionStem,
    questionData.choiceA,
    questionData.choiceB,
    questionData.choiceC,
    questionData.choiceD
  ].join(' ');
  const questionKeywords = extractKeywords(questionText);
  
  // Calculate overlap percentage
  const intersection = new Set([...passageKeywords].filter(word => questionKeywords.has(word)));
  const union = new Set([...passageKeywords, ...questionKeywords]);
  const overlap = union.size > 0 ? intersection.size / union.size : 0;
  
  let warning = null;
  let recommendation = null;
  
  if (overlap < 0.1) {
    warning = "Very low keyword overlap detected between passage and question";
    recommendation = "Check if question topics match passage content";
  } else if (overlap < 0.2) {
    warning = "Low keyword overlap detected";
    recommendation = "Review alignment between passage and question";
  }
  
  return {
    keywordOverlap: overlap,
    warning,
    recommendation
  };
}

/**
 * Check for common content misalignment patterns
 */
export function detectCommonMisalignments(questionData: QuestionData): string[] {
  const issues: string[] = [];
  
  if (!questionData.passage) return issues;
  
  const passage = questionData.passage.toLowerCase();
  const question = questionData.questionStem.toLowerCase();
  const choices = [
    questionData.choiceA.toLowerCase(),
    questionData.choiceB.toLowerCase(),
    questionData.choiceC.toLowerCase(),
    questionData.choiceD.toLowerCase()
  ].join(' ');
  
  // Technology/communication questions with non-tech passages
  if ((question.includes('technology') || question.includes('communication') || 
       question.includes('social media') || question.includes('internet')) &&
      !passage.includes('technology') && !passage.includes('communication') &&
      !passage.includes('social media') && !passage.includes('internet')) {
    issues.push("Question about technology/communication but passage doesn't contain these topics");
  }
  
  // Economic questions with non-economic passages
  if ((question.includes('economic') || question.includes('financial') || 
       question.includes('business') || question.includes('market')) &&
      !passage.includes('economic') && !passage.includes('financial') &&
      !passage.includes('business') && !passage.includes('market')) {
    issues.push("Question about economics/business but passage doesn't contain these topics");
  }
  
  // Science questions with non-science passages
  if ((question.includes('scientific') || question.includes('research') || 
       question.includes('study') || question.includes('experiment')) &&
      !passage.includes('scientific') && !passage.includes('research') &&
      !passage.includes('study') && !passage.includes('experiment')) {
    issues.push("Question about science/research but passage doesn't contain these topics");
  }
  
  // Check if choices contain topics not in passage
  if (choices.includes('social media') && !passage.includes('social media')) {
    issues.push("Answer choices mention 'social media' but passage doesn't");
  }
  
  if (choices.includes('communication') && !passage.includes('communication')) {
    issues.push("Answer choices mention 'communication' but passage doesn't");
  }
  
  return issues;
}