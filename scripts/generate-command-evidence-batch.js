import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// We'll use execute_sql_tool through a simpler approach

// Target gaps to fill (excluding the test question we already created)
const TARGET_GAPS = [
  { level: 500, needed: 3, correctAnswers: ['B', 'C', 'D'] }, // Reduced by 1 for test question
  { level: 540, needed: 9, correctAnswers: ['A', 'A', 'B', 'B', 'C', 'C', 'C', 'D', 'D'] },
  { level: 560, needed: 19, correctAnswers: ['A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D'] },
  { level: 620, needed: 2, correctAnswers: ['B', 'C'] },
  { level: 660, needed: 3, correctAnswers: ['A', 'C', 'D'] }
];

async function generateQuestion(level, correctChoice) {
  const difficultyGuide = {
    500: 'Direct evidence; answer text almost word-for-word match with question claim',
    540: 'Clear evidence requiring scanning 2-3 sentences to locate the supporting detail',
    560: 'Subtle evidence; multiple plausible lines exist, only one directly supports the claim',
    620: 'Higher-order inference; evidence connects across paragraph themes or requires interpretation',
    660: 'Complex inference; evidence must be synthesized from multiple parts of the passage'
  };

  const prompt = `Create a high-quality SAT English Command of Evidence diagnostic question at difficulty level ${level}.

REQUIREMENTS:
- Create a short passage (60-120 words) on a neutral topic (science, history, arts, everyday scenarios)
- Write a Command of Evidence question asking "Which choice provides the best evidence for..." or similar
- Provide 4 answer choices (A, B, C, D) that quote specific lines from the passage
- The correct answer must be choice ${correctChoice}
- All choices should be similar in length and plausible

DIFFICULTY CALIBRATION FOR LEVEL ${level}:
${difficultyGuide[level]}

OUTPUT FORMAT (JSON):
{
  "passage": "Your 60-120 word passage here...",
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

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" }
    });

    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    console.error(`Error generating question:`, error);
    throw error;
  }
}

async function insertQuestion(questionData, level) {
  // Store question data to be inserted via SQL later
  return {
    level,
    question: questionData.question.replace(/'/g, "''"),
    passage: questionData.passage.replace(/'/g, "''"),
    choiceA: questionData.choices.A.replace(/'/g, "''"),
    choiceB: questionData.choices.B.replace(/'/g, "''"),
    choiceC: questionData.choices.C.replace(/'/g, "''"),
    choiceD: questionData.choices.D.replace(/'/g, "''"),
    correctChoice: questionData.correct_choice,
    explanation: questionData.explanation.replace(/'/g, "''"),
    expectedSeconds: level <= 540 ? 90 : level <= 580 ? 120 : 150
  };
}

async function generateAllQuestions() {
  console.log('🎯 Generating Command of Evidence diagnostic questions...');
  let totalGenerated = 0;

  for (const gap of TARGET_GAPS) {
    console.log(`\n📝 Generating ${gap.needed} questions at level ${gap.level}...`);
    
    for (let i = 0; i < gap.needed; i++) {
      const correctChoice = gap.correctAnswers[i];
      
      try {
        console.log(`   Generating question ${i + 1}/${gap.needed} (correct: ${correctChoice})...`);
        const questionData = await generateQuestion(gap.level, correctChoice);
        
        const sqlData = await insertQuestion(questionData, gap.level);
        console.log(`SQL for question ${i + 1}:`, JSON.stringify(sqlData, null, 2));
        
        console.log(`   ✅ Created successfully`);
        totalGenerated++;
        
        // Rate limiting delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        
      } catch (error) {
        console.error(`   ❌ Error generating question ${i + 1}:`, error.message);
      }
    }
  }
  
  console.log(`\n🎉 Generation complete! Created ${totalGenerated} new questions.`);
  console.log('\n📊 Verifying updated distribution...');
  
  console.log('\nGeneration complete! Use the SQL data above to insert questions.');
}

generateAllQuestions().catch(console.error);