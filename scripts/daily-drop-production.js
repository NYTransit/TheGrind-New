import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// First batch: English Command of Evidence Level 760 (39 questions)
async function generateCommandEvidence760() {
  const batchSize = 39;
  
  // Balanced answer distribution for 39 questions: 10A, 10B, 10C, 9D
  const answerPlan = [
    ...Array(10).fill('A'),
    ...Array(10).fill('B'), 
    ...Array(10).fill('C'),
    ...Array(9).fill('D')
  ].sort(() => Math.random() - 0.5);
  
  console.log('🎯 Generating 39 Command of Evidence questions (Level 760)');
  console.log('Answer distribution:', answerPlan.reduce((acc, choice) => {
    acc[choice] = (acc[choice] || 0) + 1;
    return acc;
  }, {}));
  
  const prompt = `Generate exactly 39 high-quality SAT English Command of Evidence questions for Daily Drop practice at Level 760.

SPECIFICATIONS:
- Section: English
- Domain: Command of Evidence  
- Level: 760 (highest complexity)
- Purpose: Daily Drop practice
- Expected Time: 120 seconds per question
- Difficulty: Highest complexity; requires deep analytical skills

REQUIREMENTS:
- Create exactly 39 unique questions
- Each question asks "Which choice provides the best evidence for..." a specific claim
- Include original passages (120-200 words) with sophisticated topics
- Follow this exact correct answer sequence: ${answerPlan.join(', ')}
- All choices should quote specific lines from the passage
- Choices should be similar length and highly plausible

PASSAGE TOPICS (vary across batch):
- Complex literature analysis
- Advanced scientific concepts  
- Nuanced philosophical arguments
- Sophisticated historical analysis
- Complex social and political issues

LEVEL 760 CALIBRATION:
- Evidence requires synthesis from multiple parts of passage
- Connection between evidence and claim requires sophisticated reasoning
- Multiple highly plausible distractors, but one clearly best by evidence
- Passages contain dense, complex prose with nuanced arguments

OUTPUT FORMAT (JSON):
{
  "questions": [
    {
      "stem": "Which choice provides the best evidence for the claim that [specific sophisticated claim]?",
      "passage": "Complex passage 120-200 words...",
      "choices": {
        "A": "Quote from passage lines X-Y",
        "B": "Quote from passage lines X-Y",
        "C": "Quote from passage lines X-Y", 
        "D": "Quote from passage lines X-Y"
      },
      "correct_choice": "${answerPlan[0]}",
      "explanations": {
        "correct": "Why this evidence best supports the claim through sophisticated analysis...",
        "A_wrong": "Why A doesn't provide sufficient evidence...",
        "B_wrong": "Why B is plausible but not the strongest evidence...",
        "C_wrong": "Why C relates but doesn't directly support the claim...",
        "D_wrong": "Why D is contextually relevant but not supporting evidence..."
      }
    }
    // Continue for all 39 questions with varied passages and topics
  ]
}

Ensure all 39 questions follow the answer sequence and meet Level 760 difficulty standards.`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.7
  });

  const result = JSON.parse(response.choices[0].message.content);
  console.log(`✅ Generated ${result.questions.length} questions`);
  
  // Validate answer distribution
  const actualDistribution = result.questions.reduce((acc, q) => {
    acc[q.correct_choice] = (acc[q.correct_choice] || 0) + 1;
    return acc;
  }, {});
  
  console.log('Actual distribution:', actualDistribution);
  return result.questions;
}

async function convertToSQL(questions, metadata) {
  const { section, domain, level } = metadata;
  
  console.log('\n💾 Converting to SQL format...');
  const sqlStatements = questions.map((q, index) => {
    return `-- Question ${index + 1} (Correct: ${q.correct_choice})
('daily_drop', '${section}', '${domain}', '${domain}', ${level}, 0.95,
'${q.stem.replace(/'/g, "''")}',
'${q.passage.replace(/'/g, "''")}',
'${q.choices.A.replace(/'/g, "''")}',
'${q.choices.B.replace(/'/g, "''")}',
'${q.choices.C.replace(/'/g, "''")}',
'${q.choices.D.replace(/'/g, "''")}',
'${q.correct_choice}',
'${q.explanations.correct.replace(/'/g, "''")}',
120, false, 'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop')`;
  });
  
  // Output in manageable batches of 10
  const batchSize = 10;
  for (let i = 0; i < sqlStatements.length; i += batchSize) {
    const batch = sqlStatements.slice(i, i + batchSize);
    const batchNum = Math.floor(i / batchSize) + 1;
    
    console.log(`\n--- BATCH ${batchNum} SQL (Questions ${i + 1}-${Math.min(i + batchSize, sqlStatements.length)}) ---`);
    console.log('INSERT INTO items (');
    console.log('  bank, section, domain, subskill, level_tag, level_confidence,');
    console.log('  stem_html, passage_html, choice_a, choice_b, choice_c, choice_d,');
    console.log('  correct_choice, explanation_html, expected_seconds, calculator_allowed,');
    console.log('  source, version, active, purpose, source_bank_audit');
    console.log(') VALUES');
    console.log(batch.join(',\n\n') + ';\n');
  }
  
  return sqlStatements;
}

async function main() {
  console.log('🚀 Daily Drop Generation - Starting with Priority Target');
  console.log('Target: English - Command of Evidence - Level 760 (39 questions)');
  
  const questions = await generateCommandEvidence760();
  
  if (questions && questions.length >= 35) { // Allow some tolerance
    console.log(`\n📊 Generation Summary:`);
    console.log(`- Generated: ${questions.length} questions`);
    console.log(`- Target: 39 questions`);
    console.log(`- Success rate: ${(questions.length / 39 * 100).toFixed(1)}%`);
    
    await convertToSQL(questions, {
      section: 'english',
      domain: 'Command of Evidence', 
      level: 760
    });
    
    console.log('\n✅ Ready for database insertion');
    console.log('Next: Process remaining high-priority targets from the build list');
  } else {
    console.log('❌ Generation failed - insufficient questions produced');
  }
}

main().catch(console.error);