import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Level 540: Need 9 questions with balanced distribution
const TARGET_ANSWERS = ['A', 'A', 'B', 'B', 'C', 'C', 'C', 'D', 'D'];

async function generateLevel540Question(correctChoice, questionNum) {
  const prompt = `Create a high-quality SAT English Command of Evidence diagnostic question at difficulty level 540.

REQUIREMENTS:
- Create a passage (80-140 words) on topics like technology, social studies, arts, or science
- Write a Command of Evidence question asking "Which choice provides the best evidence for..." or "According to the passage, which choice best supports the claim that..."
- Provide 4 answer choices (A, B, C, D) that quote specific lines from the passage
- The correct answer must be choice ${correctChoice}
- All choices should be similar in length and plausible

DIFFICULTY CALIBRATION FOR LEVEL 540:
Clear evidence requiring scanning 2-3 sentences to locate the supporting detail. The correct answer should require connecting information across multiple sentences but still be relatively straightforward.

OUTPUT FORMAT (JSON):
{
  "passage": "Your 80-140 word passage here...",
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
    level: 540,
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

async function generateAllLevel540Questions() {
  console.log('🎯 Generating 9 Command of Evidence questions at level 540...\n');
  const questions = [];

  for (let i = 0; i < TARGET_ANSWERS.length; i++) {
    const correctChoice = TARGET_ANSWERS[i];
    console.log(`Generating question ${i + 1}/9 (correct: ${correctChoice})...`);
    
    try {
      const questionData = await generateLevel540Question(correctChoice, i + 1);
      questions.push(questionData);
      console.log(`✅ Generated successfully\n`);
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`❌ Error generating question ${i + 1}:`, error.message);
    }
  }

  console.log('📋 Generated SQL statements for all level 540 questions:\n');
  
  questions.forEach((q, i) => {
    console.log(`-- Question ${i + 1} (Correct: ${q.correctChoice})`);
    console.log(`('diagnostic', 'english', 'Command of Evidence', 'Command of Evidence', ${q.level}, 0.95,`);
    console.log(`'${q.question}',`);
    console.log(`'${q.passage}',`);
    console.log(`'${q.choiceA}',`);
    console.log(`'${q.choiceB}',`);
    console.log(`'${q.choiceC}',`);
    console.log(`'${q.choiceD}',`);
    console.log(`'${q.correctChoice}',`);
    console.log(`'${q.explanation}',`);
    console.log(`${q.expectedSeconds}, false, 'generated', 1, true, ARRAY['diagnostic'], 'diagnostic')${i === questions.length - 1 ? ';' : ','}\n`);
  });

  return questions;
}

generateAllLevel540Questions().catch(console.error);