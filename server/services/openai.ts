import OpenAI from "openai";
import { Item } from "../../shared/schema.js";
import { logger } from "../utils/logger.js";
import { openaiCircuitBreaker, withCircuitBreaker } from "../utils/circuitBreaker.js";

// Validate OpenAI API key at startup for production reliability
if (!process.env.OPENAI_API_KEY) {
  throw new Error('Missing required environment variable: OPENAI_API_KEY. Question generation will fail without this.');
}

if (process.env.OPENAI_API_KEY.length < 20) {
  throw new Error('OPENAI_API_KEY appears to be invalid (too short). Please check your API key.');
}

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

// Test API connection at startup in production
if (process.env.NODE_ENV === 'production') {
  openai.models.list().catch(error => {
    logger.error('OpenAI API connection failed at startup', error);
    throw new Error('OpenAI API is not accessible. Check your API key and network connection.');
  });
}

export interface GenerateItemRequest {
  track: "english" | "math";
  level: number;
  subskill: string;
  domain: string;
  passageRef?: string;
  calculatorAllowed?: boolean;
}

export interface GeneratedItem {
  stemHtml: string;
  stemTex?: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  choiceD: string;
  correctChoice: "A" | "B" | "C" | "D";
  explanationHtml: string;
  workedSolutionTex?: string;
  expectedSeconds: number;
  calculatorAllowed: boolean;
}

export async function generateItem(request: GenerateItemRequest): Promise<GeneratedItem> {
  const prompt = buildPrompt(request);
  
  // Use circuit breaker for API resilience
  const generateWithCircuitBreaker = withCircuitBreaker(openaiCircuitBreaker);
  
  try {
    const response = await generateWithCircuitBreaker(async () => {
      return await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert SAT question generator. Create high-quality, SAT-style questions that match the requested level and subskill. Always produce exactly four unique choices A-D with one correct answer. Respond with valid JSON only."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: request.track === "english" ? 0.2 : 0.4,
      max_tokens: 2000
      });
    });

    const result = JSON.parse(response.choices[0].message.content!);
    
    // Validate required fields
    if (!result.stemHtml || !result.choiceA || !result.choiceB || !result.choiceC || !result.choiceD || !result.correctChoice) {
      throw new Error("Generated item missing required fields");
    }

    return {
      stemHtml: result.stemHtml,
      stemTex: result.stemTex || null,
      choiceA: result.choiceA,
      choiceB: result.choiceB,
      choiceC: result.choiceC,
      choiceD: result.choiceD,
      correctChoice: result.correctChoice,
      explanationHtml: result.explanationHtml || "",
      workedSolutionTex: result.workedSolutionTex || null,
      expectedSeconds: result.expectedSeconds || (request.track === "english" ? 60 : 90),
      calculatorAllowed: request.calculatorAllowed || false,
    };
  } catch (error) {
    console.error("Error generating item:", error);
    throw new Error("Failed to generate question item");
  }
}

function buildPrompt(request: GenerateItemRequest): string {
  const levelMapping = {
    1: "500", 2: "520", 3: "540", 4: "560", 5: "580", 6: "600",
    7: "620", 8: "640", 9: "660", 10: "680", 11: "700", 12: "720-780"
  };

  let prompt = `Generate a SAT ${request.track} question for Level ${request.level} (approximately ${levelMapping[request.level as keyof typeof levelMapping]} score range).

Domain: ${request.domain}
Subskill: ${request.subskill}
`;

  if (request.track === "math") {
    prompt += `Calculator allowed: ${request.calculatorAllowed ? "Yes" : "No"}
Expected time: ~90 seconds
Use TeX format for mathematical expressions in stemTex and workedSolutionTex fields.
Avoid slash division (use \\frac{}{} instead).
`;
  } else {
    prompt += `Expected time: ~60 seconds
For reading questions, include context but avoid requiring outside knowledge.
`;
  }

  prompt += `
Requirements:
1. Create exactly 4 unique answer choices (A, B, C, D)
2. Only ONE choice should be correct
3. Ensure all distractors are plausible but clearly incorrect
4. Match SAT style and difficulty for the specified level
5. Include a clear, concise explanation of why the correct answer is right

Respond with JSON in this exact format:
{
  "stemHtml": "Question stem in HTML format",
  "stemTex": "Mathematical expressions in TeX format (math only)",
  "choiceA": "First answer choice",
  "choiceB": "Second answer choice", 
  "choiceC": "Third answer choice",
  "choiceD": "Fourth answer choice",
  "correctChoice": "A|B|C|D",
  "explanationHtml": "Explanation of correct answer",
  "workedSolutionTex": "Step-by-step solution in TeX (math only)",
  "expectedSeconds": ${request.track === "english" ? 60 : 90}
}`;

  return prompt;
}

export async function generatePassage(lengthType: "short" | "long", themes: string[]): Promise<string> {
  const prompt = `Generate a ${lengthType} SAT reading passage suitable for comprehension questions.
Length: ${lengthType === "short" ? "150-250 words" : "400-600 words"}
Themes: ${themes.join(", ")}

Requirements:
1. Age-appropriate content for high school students
2. Engaging but academic writing style
3. Clear structure with identifiable main ideas
4. Rich enough for inference and analysis questions
5. No controversial or restricted topics

Respond with only the passage text in HTML format.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert at creating SAT reading passages. Generate high-quality, engaging passages suitable for standardized testing."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.3,
    });

    return response.choices[0].message.content!;
  } catch (error) {
    console.error("Error generating passage:", error);
    throw new Error("Failed to generate reading passage");
  }
}
