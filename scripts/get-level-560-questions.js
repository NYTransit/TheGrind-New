import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Level 560: Need 19 questions with balanced distribution
const TARGET_ANSWERS = ['A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D'];

async function generateAndFormatQuestion(correctChoice, questionNum) {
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

  const questionData = JSON.parse(response.choices[0].message.content);
  
  // Format for SQL insertion
  return `-- Question ${questionNum} (Correct: ${correctChoice})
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
}

async function generateBatch(startIdx, endIdx) {
  console.log(`Generating questions ${startIdx + 1}-${endIdx}...`);
  const sqlStatements = [];
  
  for (let i = startIdx; i < endIdx; i++) {
    const correctChoice = TARGET_ANSWERS[i];
    try {
      const sqlStatement = await generateAndFormatQuestion(correctChoice, i + 1);
      sqlStatements.push(sqlStatement);
      console.log(`✅ Generated question ${i + 1}/19`);
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`❌ Error generating question ${i + 1}:`, error.message);
    }
  }
  
  return sqlStatements;
}

// Generate first batch (1-5)
generateBatch(0, 5).then(statements => {
  console.log('\n=== FIRST BATCH SQL (Questions 1-5) ===');
  console.log('INSERT INTO items (');
  console.log('  bank, section, domain, subskill, level_tag, level_confidence,');
  console.log('  stem_html, passage_html, choice_a, choice_b, choice_c, choice_d,');
  console.log('  correct_choice, explanation_html, expected_seconds, calculator_allowed,');
  console.log('  source, version, active, purpose, source_bank_audit');
  console.log(') VALUES');
  console.log(statements.join(',\n\n') + ';');
}).catch(console.error);