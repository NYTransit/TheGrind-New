import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Level 560: Need 19 questions with balanced distribution (5 each for A,B,C,D, plus 4 extra distributed)
const TARGET_ANSWERS = ['A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D'];

async function generateLevel560Question(correctChoice, questionNum) {
  const prompt = `Create a high-quality SAT English Command of Evidence diagnostic question at difficulty level 560.

REQUIREMENTS:
- Create a passage (90-160 words) on complex topics like literature, science, history, or social issues
- Write a Command of Evidence question asking "Which choice provides the best evidence for..." or "According to the passage, which choice best supports the claim that..."
- Provide 4 answer choices (A, B, C, D) that quote specific lines from the passage
- The correct answer must be choice ${correctChoice}
- All choices should be similar in length and plausible

DIFFICULTY CALIBRATION FOR LEVEL 560:
Subtle evidence; multiple plausible lines exist, only one directly supports the claim. The correct answer should require careful analysis to distinguish from compelling distractors. Evidence may be less direct and require interpretation.

OUTPUT FORMAT (JSON):
{
  "passage": "Your 90-160 word passage here...",
  "question": "Your Command of Evidence question stem...",
  "choices": {
    "A": "Quote from passage",
    "B": "Quote from passage", 
    "C": "Quote from passage",
    "D": "Quote from passage"
  },
  "correct_choice": "${correctChoice}",
  "explanation": "Brief explanation of why ${correctChoice} is correct and others are wrong"
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  const questionData = JSON.parse(response.choices[0].message.content);
  
  // Format for SQL insertion
  return {
    level: 560,
    question: questionData.question.replace(/'/g, "''"),
    passage: questionData.passage.replace(/'/g, "''"),
    choiceA: questionData.choices.A.replace(/'/g, "''"),
    choiceB: questionData.choices.B.replace(/'/g, "''"),
    choiceC: questionData.choices.C.replace(/'/g, "''"),
    choiceD: questionData.choices.D.replace(/'/g, "''"),
    correctChoice: questionData.correct_choice,
    explanation: questionData.explanation.replace(/'/g, "''"),
    expectedSeconds: 120
  };
}

async function generateAllLevel560Questions() {
  console.log('🎯 Generating 19 Command of Evidence questions at level 560...\n');
  const questions = [];

  for (let i = 0; i < TARGET_ANSWERS.length; i++) {
    const correctChoice = TARGET_ANSWERS[i];
    console.log(`Generating question ${i + 1}/19 (correct: ${correctChoice})...`);
    
    try {
      const questionData = await generateLevel560Question(correctChoice, i + 1);
      questions.push(questionData);
      console.log(`✅ Generated successfully`);
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Log SQL for every 5 questions to track progress
      if ((i + 1) % 5 === 0) {
        console.log(`\n--- Generated ${i + 1}/19 questions so far ---\n`);
      }
    } catch (error) {
      console.error(`❌ Error generating question ${i + 1}:`, error.message);
    }
  }

  console.log('\n🎉 All 19 level 560 questions generated! Ready for SQL insertion.\n');
  console.log(`Generated ${questions.length} questions with distribution:`);
  const distribution = questions.reduce((acc, q) => {
    acc[q.correctChoice] = (acc[q.correctChoice] || 0) + 1;
    return acc;
  }, {});
  console.log(distribution);
  
  return questions;
}

generateAllLevel560Questions().catch(console.error);