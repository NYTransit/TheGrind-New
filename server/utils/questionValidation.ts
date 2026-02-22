import OpenAI from "openai";

// Initialize OpenAI client for AI-powered validation
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface ValidationResult {
  isValid: boolean;
  confidence: number;
  issues: string[];
  recommendations: string[];
  keywordOverlap: number;
}

interface QuestionData {
  passage?: string;
  questionStem: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  choiceD: string;
}

/**
 * Comprehensive question validation system to detect content alignment issues
 */
export class QuestionValidator {
  
  /**
   * Basic keyword overlap check - fast and lightweight
   */
  private checkKeywordOverlap(passage: string, questionData: QuestionData): number {
    if (!passage) return 0;
    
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
    
    const passageKeywords = extractKeywords(passage);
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
    
    return union.size > 0 ? intersection.size / union.size : 0;
  }
  
  /**
   * AI-powered content alignment validation using OpenAI
   */
  private async checkAIAlignment(passage: string, questionData: QuestionData): Promise<{
    isAligned: boolean;
    confidence: number;
    explanation: string;
  }> {
    if (!passage) {
      return { isAligned: true, confidence: 1.0, explanation: "No passage provided - math question" };
    }
    
    try {
      const prompt = `You are an expert SAT test validator. Analyze whether this reading comprehension question can be answered using ONLY the information provided in the passage.

PASSAGE:
${passage}

QUESTION: ${questionData.questionStem}

ANSWER CHOICES:
A. ${questionData.choiceA}
B. ${questionData.choiceB}
C. ${questionData.choiceC}
D. ${questionData.choiceD}

Respond in JSON format with:
{
  "canAnswerFromPassage": true/false,
  "confidence": 0.0-1.0,
  "explanation": "Brief explanation of alignment or misalignment"
}

The question should be answerable using evidence from the passage. If the question asks about topics not covered in the passage, or requires outside knowledge, mark as false.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.1
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        isAligned: result.canAnswerFromPassage || false,
        confidence: result.confidence || 0.0,
        explanation: result.explanation || "Unable to analyze alignment"
      };
      
    } catch (error) {
      console.error("AI validation error:", error);
      return {
        isAligned: true, // Default to passing if AI check fails
        confidence: 0.0,
        explanation: "AI validation unavailable"
      };
    }
  }
  
  /**
   * Main validation function that combines multiple checks
   */
  async validateQuestion(questionData: QuestionData): Promise<ValidationResult> {
    const issues: string[] = [];
    const recommendations: string[] = [];
    let isValid = true;
    
    // Skip validation for math questions (no passage)
    if (!questionData.passage) {
      return {
        isValid: true,
        confidence: 1.0,
        issues: [],
        recommendations: [],
        keywordOverlap: 1.0
      };
    }
    
    // Basic keyword overlap check
    const keywordOverlap = this.checkKeywordOverlap(questionData.passage, questionData);
    
    if (keywordOverlap < 0.1) {
      issues.push("Very low keyword overlap between passage and question/answers");
      recommendations.push("Check if question topics match passage content");
      isValid = false;
    } else if (keywordOverlap < 0.2) {
      issues.push("Low keyword overlap detected");
      recommendations.push("Review alignment between passage and question");
    }
    
    // AI-powered alignment check
    const aiResult = await this.checkAIAlignment(questionData.passage, questionData);
    
    if (!aiResult.isAligned && aiResult.confidence > 0.7) {
      issues.push(`Content misalignment detected: ${aiResult.explanation}`);
      recommendations.push("Rewrite question to match passage content or replace passage");
      isValid = false;
    } else if (!aiResult.isAligned && aiResult.confidence > 0.5) {
      issues.push(`Possible content misalignment: ${aiResult.explanation}`);
      recommendations.push("Manual review recommended");
    }
    
    // Additional structural checks
    if (questionData.questionStem.length < 10) {
      issues.push("Question stem is too short");
      recommendations.push("Expand question with more specific details");
    }
    
    if (questionData.choiceA.length < 5 || questionData.choiceB.length < 5 || 
        questionData.choiceC.length < 5 || questionData.choiceD.length < 5) {
      issues.push("One or more answer choices are too short");
      recommendations.push("Provide more detailed answer choices");
    }
    
    return {
      isValid: isValid && issues.length === 0,
      confidence: aiResult.confidence,
      issues,
      recommendations,
      keywordOverlap
    };
  }
  
  /**
   * Batch validation for multiple questions
   */
  async validateQuestions(questions: QuestionData[]): Promise<{
    totalQuestions: number;
    validQuestions: number;
    flaggedQuestions: number;
    results: (ValidationResult & { questionId?: string })[];
  }> {
    const results = await Promise.all(
      questions.map(async (q, index) => ({
        questionId: `Q${index + 1}`,
        ...(await this.validateQuestion(q))
      }))
    );
    
    const validQuestions = results.filter(r => r.isValid).length;
    const flaggedQuestions = results.filter(r => !r.isValid).length;
    
    return {
      totalQuestions: questions.length,
      validQuestions,
      flaggedQuestions,
      results
    };
  }
}

export const questionValidator = new QuestionValidator();