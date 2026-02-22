import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Remaining 14 questions for level 560 (already have 5)
const REMAINING_ANSWERS = ['B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'D'];

async function generateQuestion(correctChoice, questionNum) {
  const prompt = `Create a high-quality SAT English Command of Evidence diagnostic question at difficulty level 560.

REQUIREMENTS:
- Create a passage (90-160 words) on complex topics like literature, science, history, or social issues
- Write a Command of Evidence question asking "Which choice provides the best evidence for..." 
- Provide 4 answer choices (A, B, C, D) that quote specific lines from the passage
- The correct answer must be choice ${correctChoice}
- All choices should be similar in length and plausible

DIFFICULTY CALIBRATION FOR LEVEL 560:
Subtle evidence; multiple plausible lines exist, only one directly supports the claim. The correct answer should require careful analysis to distinguish from compelling distractors.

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

async function generateAllRemaining() {
  console.log('🎯 Generating remaining 14 level 560 questions...\n');
  const sqlStatements = [];

  for (let i = 0; i < REMAINING_ANSWERS.length; i++) {
    const correctChoice = REMAINING_ANSWERS[i];
    const questionNum = i + 6; // Starting from question 6 since we have 5 already
    
    try {
      console.log(`Generating question ${questionNum}/19 (correct: ${correctChoice})...`);
      const questionData = await generateQuestion(correctChoice, questionNum);
      
      const sql = `-- Question ${questionNum} (Correct: ${correctChoice})
('diagnostic', 'english', 'Command of Evidence', 'Command of Evidence', 560, 0.95,
'${questionData.question.replace(/'/g, "''")}',
'${questionData.passage.replace(/'/g, "''")}',
'${questionData.choices.A.replace(/'/g, "''")}',
'${questionData.choices.B.replace(/'/g, "''")}',
'${questionData.choices.C.replace(/'/g, "''")}',
'${questionData.choices.D.replace(/'/g, "''")}',
'${questionData.correct_choice}',
'${questionData.explanation.replace(/'/g, "''")}',
120, false, 'generated', 1, true, ARRAY['diagnostic'], 'diagnostic')`;

      sqlStatements.push(sql);
      console.log(`✅ Generated question ${questionNum}`);
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Output batch every 5 questions for immediate insertion
      if ((i + 1) % 5 === 0) {
        console.log(`\n--- BATCH ${Math.ceil((i + 1) / 5)} SQL ---`);
        console.log('INSERT INTO items (');
        console.log('  bank, section, domain, subskill, level_tag, level_confidence,');
        console.log('  stem_html, passage_html, choice_a, choice_b, choice_c, choice_d,');
        console.log('  correct_choice, explanation_html, expected_seconds, calculator_allowed,');
        console.log('  source, version, active, purpose, source_bank_audit');
        console.log(') VALUES');
        console.log(sqlStatements.slice(-5).join(',\n\n') + ';\n');
      }
    } catch (error) {
      console.error(`❌ Error generating question ${questionNum}:`, error.message);
    }
  }
  
  // Output any remaining questions
  if (sqlStatements.length % 5 !== 0) {
    const remaining = sqlStatements.slice(-(sqlStatements.length % 5));
    console.log(`\n--- FINAL BATCH SQL ---`);
    console.log('INSERT INTO items (');
    console.log('  bank, section, domain, subskill, level_tag, level_confidence,');
    console.log('  stem_html, passage_html, choice_a, choice_b, choice_c, choice_d,');
    console.log('  correct_choice, explanation_html, expected_seconds, calculator_allowed,');
    console.log('  source, version, active, purpose, source_bank_audit');
    console.log(') VALUES');
    console.log(remaining.join(',\n\n') + ';\n');
  }

  console.log(`🎉 Generated all ${sqlStatements.length} remaining level 560 questions!`);
  const distribution = REMAINING_ANSWERS.reduce((acc, choice) => {
    acc[choice] = (acc[choice] || 0) + 1;
    return acc;
  }, {});
  console.log('Distribution:', distribution);
}

generateAllRemaining().catch(console.error);