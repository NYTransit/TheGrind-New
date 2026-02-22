import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ValidationResult {
  isValid: boolean;
  score: number; // 0-100
  issues: string[];
  suggestions: string[];
  correctAnswerJustification: string;
}

export interface SATValidationResult {
  main_idea: string;
  choice_analysis: {
    A: { label: "Supported" | "Weakly Supported" | "Not Supported"; reason: string };
    B: { label: "Supported" | "Weakly Supported" | "Not Supported"; reason: string };
    C: { label: "Supported" | "Weakly Supported" | "Not Supported"; reason: string };
    D: { label: "Supported" | "Weakly Supported" | "Not Supported"; reason: string };
  };
  best_choice: "A" | "B" | "C" | "D";
  credited_answer_matches: boolean;
  scores: {
    evidence_alignment: number; // 0-2
    choice_clarity: number; // 0-2
    scope_control: number; // 0-2
    uniqueness: number; // 0-2
    distractor_quality: number; // 0-2
  };
  average_score: number;
  pass_fail: "PASS" | "FAIL";
  issue_tag?: "credited_answer_wrong" | "ambiguous" | "out_of_scope" | "too_broad" | "too_subjective";
}

export class QuestionValidator {
  async validateSATQuestion(
    passage: string,
    question: string,
    choices: { A: string; B: string; C: string; D: string },
    creditedAnswer: string
  ): Promise<SATValidationResult> {
    try {
      const prompt = `PASSAGE:
${passage}

QUESTION:
${question}

CHOICES:
A) ${choices.A}
B) ${choices.B}
C) ${choices.C}
D) ${choices.D}

CREDITED ANSWER: ${creditedAnswer}

TASK:
1. Identify the passage's main idea in one sentence.
2. For each choice, label it Supported, Weakly Supported, or Not Supported, with a one-line reason quoting or closely paraphrasing the passage.
3. Name the single best choice by SAT standards.
4. Say whether the credited answer matches that best choice.
5. Score five aspects from 0 to 2: evidence alignment, choice clarity, scope control, uniqueness of the correct answer, and distractor quality.

Respond with valid JSON only in this exact format:
{
  "main_idea": "passage main idea in one sentence",
  "choice_analysis": {
    "A": {"label": "Supported/Weakly Supported/Not Supported", "reason": "one-line reason with passage quote"},
    "B": {"label": "Supported/Weakly Supported/Not Supported", "reason": "one-line reason with passage quote"},
    "C": {"label": "Supported/Weakly Supported/Not Supported", "reason": "one-line reason with passage quote"},
    "D": {"label": "Supported/Weakly Supported/Not Supported", "reason": "one-line reason with passage quote"}
  },
  "best_choice": "A/B/C/D",
  "credited_answer_matches": true/false,
  "scores": {
    "evidence_alignment": 0-2,
    "choice_clarity": 0-2,
    "scope_control": 0-2,
    "uniqueness": 0-2,
    "distractor_quality": 0-2
  }
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: "You are an SAT content reviewer. Use only the passage. Be strict. Respond with valid JSON only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0
      });

      const result = JSON.parse(response.choices[0].message.content!);
      
      // Calculate average score
      const scores = result.scores;
      const average = (scores.evidence_alignment + scores.choice_clarity + scores.scope_control + scores.uniqueness + scores.distractor_quality) / 5;
      result.average_score = Math.round(average * 100) / 100;
      
      // Determine pass/fail and issue tags
      const supportedChoices = Object.values(result.choice_analysis).filter((choice: any) => choice.label === "Supported").length;
      
      if (!result.credited_answer_matches) {
        result.pass_fail = "FAIL";
        result.issue_tag = "credited_answer_wrong";
      } else if (supportedChoices > 1) {
        result.pass_fail = "FAIL";
        result.issue_tag = "ambiguous";
      } else if (average < 1.20) {
        result.pass_fail = "FAIL";
        if (scores.scope_control < 1) result.issue_tag = "out_of_scope";
        else if (scores.choice_clarity < 1) result.issue_tag = "too_broad";
        else result.issue_tag = "too_subjective";
      } else {
        result.pass_fail = "PASS";
      }
      
      return result as SATValidationResult;

    } catch (error) {
      console.error("Error validating SAT question:", error);
      throw error;
    }
  }

  async validatePassageQuestion(
    passage: string,
    question: string,
    choices: { A: string; B: string; C: string; D: string },
    correctChoice: string
  ): Promise<ValidationResult> {
    try {
      const prompt = `You are an expert SAT question validator. Analyze this reading comprehension question for factual accuracy and educational validity.

PASSAGE:
${passage}

QUESTION: 
${question}

ANSWER CHOICES:
A) ${choices.A}
B) ${choices.B}
C) ${choices.C}
D) ${choices.D}

MARKED CORRECT ANSWER: ${correctChoice}

Please validate:
1. Is the correct answer directly supported by facts/evidence in the passage?
2. Are the answer choices factual rather than opinion-based?
3. Can students find clear textual evidence for the correct answer?
4. Are there any logical inconsistencies?

Respond with JSON in this exact format:
{
  "isValid": boolean,
  "score": number (0-100),
  "issues": ["list of specific problems"],
  "suggestions": ["list of specific improvements"],
  "correctAnswerJustification": "explanation of why marked answer is/isn't supported by passage"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: "You are an expert SAT reading comprehension validator. Provide detailed, factual analysis of question quality and accuracy."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1
      });

      const result = JSON.parse(response.choices[0].message.content!);
      return result as ValidationResult;

    } catch (error) {
      console.error("Error validating question:", error);
      return {
        isValid: false,
        score: 0,
        issues: ["Validation service error"],
        suggestions: [],
        correctAnswerJustification: "Could not validate due to technical error"
      };
    }
  }

  async validateDiagnosticQuestion(questionId: string, storage: any): Promise<ValidationResult> {
    try {
      // Get question data from database
      const itemWithPassage = await storage.getItemWithPassage(questionId);
      if (!itemWithPassage?.item) {
        return {
          isValid: false,
          score: 0,
          issues: ["Question not found"],
          suggestions: [],
          correctAnswerJustification: "Question does not exist"
        };
      }

      const item = itemWithPassage.item;
      const passage = itemWithPassage.passage;

      // Skip validation if no passage (standalone questions)
      if (!passage?.textHtml && !item.passageHtml) {
        return {
          isValid: true,
          score: 95,
          issues: [],
          suggestions: [],
          correctAnswerJustification: "Standalone question - no passage validation needed"
        };
      }

      const passageText = passage?.textHtml || item.passageHtml || "";
      const choices = {
        A: item.choiceA,
        B: item.choiceB,
        C: item.choiceC,
        D: item.choiceD
      };

      return await this.validatePassageQuestion(
        passageText,
        item.stemHtml,
        choices,
        item.correctChoice
      );
    } catch (error) {
      console.error(`Error validating question ${questionId}:`, error);
      return {
        isValid: false,
        score: 0,
        issues: ["Database or validation error"],
        suggestions: [],
        correctAnswerJustification: "Technical error during validation"
      };
    }
  }

  async batchValidateQuestions(questionIds: string[], storage: any): Promise<Map<string, ValidationResult>> {
    const results = new Map<string, ValidationResult>();
    
    // Process in small batches to avoid rate limits
    const batchSize = 5;
    for (let i = 0; i < questionIds.length; i += batchSize) {
      const batch = questionIds.slice(i, i + batchSize);
      const batchPromises = batch.map(async (id) => {
        try {
          const result = await this.validateDiagnosticQuestion(id, storage);
          return { id, result };
        } catch (error) {
          console.error(`Failed to validate question ${id}:`, error);
          return {
            id,
            result: {
              isValid: false,
              score: 0,
              issues: ["Validation failed"],
              suggestions: [],
              correctAnswerJustification: "Validation error"
            } as ValidationResult
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      batchResults.forEach(({ id, result }) => {
        results.set(id, result);
      });

      // Rate limiting delay
      if (i + batchSize < questionIds.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return results;
  }
}

export const questionValidator = new QuestionValidator();