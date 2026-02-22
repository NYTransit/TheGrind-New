import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Level 620: 2 questions (B, C)
// Level 660: 3 questions (A, C, D)
const QUESTION_PLAN = [
  { level: 620, correct: 'B', expectedSeconds: 150 },
  { level: 620, correct: 'C', expectedSeconds: 150 },
  { level: 660, correct: 'A', expectedSeconds: 150 },
  { level: 660, correct: 'C', expectedSeconds: 150 },
  { level: 660, correct: 'D', expectedSeconds: 150 }
];

async function generateQuestion(level, correctChoice) {
  const difficultyGuide = {
    620: 'Higher-order inference; evidence connects across paragraph themes or requires interpretation. Multiple sentences must be synthesized to understand the supporting evidence.',
    660: 'Complex inference; evidence must be synthesized from multiple parts of the passage. The connection between evidence and claim requires sophisticated reasoning.'
  };

  const prompt = `Create a high-quality SAT English Command of Evidence diagnostic question at difficulty level ${level}.

REQUIREMENTS:
- Create a passage (100-180 words) on sophisticated topics like complex literature, advanced science, philosophy, or nuanced social issues
- Write a Command of Evidence question asking "Which choice provides the best evidence for..." 
- Provide 4 answer choices (A, B, C, D) that quote specific lines from the passage
- The correct answer must be choice ${correctChoice}
- All choices should be similar in length and plausible

DIFFICULTY CALIBRATION FOR LEVEL ${level}:
${difficultyGuide[level]}

OUTPUT FORMAT (JSON):
{
  "passage": "Your passage here...",
  "question": "Your question stem...",
  "choices": {
    "A": "Quote from passage",
    "B": "Quote from passage", 
    "C": "Quote from passage",
    "D": "Quote from passage"
  },
  "correct_choice": "${correctChoice}",
  "explanation": "Brief explanation..."
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  return JSON.parse(response.choices[0].message.content);
}

async function generateHighLevelQuestions() {
  console.log('🎯 Generating final Command of Evidence questions (levels 620 & 660)...\n');
  const sqlStatements = [];

  for (let i = 0; i < QUESTION_PLAN.length; i++) {
    const { level, correct, expectedSeconds } = QUESTION_PLAN[i];
    
    try {
      console.log(`Generating level ${level} question (correct: ${correct})...`);
      const questionData = await generateQuestion(level, correct);
      
      const sql = `-- Level ${level} Question (Correct: ${correct})
('diagnostic', 'english', 'Command of Evidence', 'Command of Evidence', ${level}, 0.95,
'${questionData.question.replace(/'/g, "''")}',
'${questionData.passage.replace(/'/g, "''")}',
'${questionData.choices.A.replace(/'/g, "''")}',
'${questionData.choices.B.replace(/'/g, "''")}',
'${questionData.choices.C.replace(/'/g, "''")}',
'${questionData.choices.D.replace(/'/g, "''")}',
'${questionData.correct_choice}',
'${questionData.explanation.replace(/'/g, "''")}',
${expectedSeconds}, false, 'generated', 1, true, ARRAY['diagnostic'], 'diagnostic')`;

      sqlStatements.push(sql);
      console.log(`✅ Generated level ${level} question`);
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (error) {
      console.error(`❌ Error generating level ${level} question:`, error.message);
    }
  }

  console.log('\n--- HIGH-LEVEL QUESTIONS SQL ---');
  console.log('INSERT INTO items (');
  console.log('  bank, section, domain, subskill, level_tag, level_confidence,');
  console.log('  stem_html, passage_html, choice_a, choice_b, choice_c, choice_d,');
  console.log('  correct_choice, explanation_html, expected_seconds, calculator_allowed,');
  console.log('  source, version, active, purpose, source_bank_audit');
  console.log(') VALUES');
  console.log(sqlStatements.join(',\n\n') + ';\n');

  console.log(`🎉 Generated all ${sqlStatements.length} high-level questions!`);
  console.log('Level 620: 2 questions (B, C)');
  console.log('Level 660: 3 questions (A, C, D)');
}

generateHighLevelQuestions().catch(console.error);