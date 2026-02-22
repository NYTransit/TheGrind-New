import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Complete Daily Drop build queue (prioritized by largest deficits)
const BUILD_QUEUE = [
  // Priority 1: 39 questions each
  { section: 'english', domain: 'Command of Evidence', level: 760, needed: 39 },
  { section: 'english', domain: 'Craft and Structure', level: 760, needed: 39 },
  { section: 'english', domain: 'Expression of Ideas', level: 520, needed: 39 },
  { section: 'english', domain: 'Information and Ideas', level: 640, needed: 39 },
  { section: 'english', domain: 'Information and Ideas', level: 760, needed: 39 },
  { section: 'english', domain: 'Organization', level: 520, needed: 39 },
  { section: 'english', domain: 'Organization', level: 720, needed: 39 },
  { section: 'english', domain: 'Standard English Conventions', level: 720, needed: 39 },
  { section: 'english', domain: 'Words in Context', level: 560, needed: 39 },
  { section: 'english', domain: 'Words in Context', level: 640, needed: 39 },
  { section: 'english', domain: 'Words in Context', level: 680, needed: 39 },
  { section: 'math', domain: 'Advanced Math', level: 660, needed: 39 },
  { section: 'math', domain: 'Functions', level: 620, needed: 39 },
  
  // Priority 2: 38 questions each
  { section: 'english', domain: 'Command of Evidence', level: 720, needed: 38 },
  { section: 'english', domain: 'Craft and Structure', level: 680, needed: 38 },
  { section: 'english', domain: 'Craft and Structure', level: 700, needed: 38 },
  { section: 'english', domain: 'Expression of Ideas', level: 620, needed: 38 },
  { section: 'english', domain: 'Information and Ideas', level: 680, needed: 38 },
  { section: 'english', domain: 'Words in Context', level: 700, needed: 38 },
  { section: 'math', domain: 'Algebra', level: 560, needed: 38 },
  { section: 'math', domain: 'Advanced Math', level: 520, needed: 38 },
  { section: 'math', domain: 'Advanced Math', level: 560, needed: 38 },
  { section: 'math', domain: 'Advanced Math', level: 580, needed: 38 }
  // ... more entries follow same pattern
];

// Domain-specific generation templates
const GENERATION_CONFIGS = {
  english: {
    'Command of Evidence': {
      requiresPassage: true,
      stemTemplate: 'Which choice provides the best evidence for',
      timingBase: 90,
      choiceFormat: 'passage_quotes'
    },
    'Craft and Structure': {
      requiresPassage: true,
      stemTemplate: 'The author\'s tone/purpose/function',
      timingBase: 75,
      choiceFormat: 'analysis_options'
    },
    'Words in Context': {
      requiresPassage: true,
      stemTemplate: 'As used in the passage, [word] most nearly means',
      timingBase: 60,
      choiceFormat: 'word_definitions'
    },
    'Expression of Ideas': {
      requiresPassage: false,
      stemTemplate: 'Which choice most effectively',
      timingBase: 70,
      choiceFormat: 'style_options'
    },
    'Information and Ideas': {
      requiresPassage: true,
      stemTemplate: 'According to the passage/The main idea',
      timingBase: 80,
      choiceFormat: 'content_analysis'
    },
    'Organization': {
      requiresPassage: false,
      stemTemplate: 'Which choice provides the most logical',
      timingBase: 65,
      choiceFormat: 'sequence_options'
    },
    'Standard English Conventions': {
      requiresPassage: false,
      stemTemplate: 'Which choice corrects the error',
      timingBase: 55,
      choiceFormat: 'grammar_corrections'
    }
  },
  math: {
    'Advanced Math': { timingBase: 105, calculatorUsed: false },
    'Functions': { timingBase: 95, calculatorUsed: false },
    'Algebra': { timingBase: 85, calculatorUsed: false },
    'Geometry': { timingBase: 100, calculatorUsed: true },
    'Data and Statistics': { timingBase: 110, calculatorUsed: true },
    'Word Problems': { timingBase: 120, calculatorUsed: true },
    'Linear Equations': { timingBase: 80, calculatorUsed: false },
    'Quadratics': { timingBase: 95, calculatorUsed: false },
    'Exponents and Radicals': { timingBase: 90, calculatorUsed: false },
    'Complex Numbers': { timingBase: 100, calculatorUsed: false }
  }
};

function getLevelCalibration(section, level) {
  const calibrations = {
    english: {
      520: 'Basic comprehension, straightforward grammar',
      560: 'Moderate inference, subtle analysis',
      620: 'Complex analysis, sophisticated reasoning',
      640: 'Advanced synthesis, nuanced interpretation',
      680: 'Expert-level analysis, complex reasoning',
      700: 'Highly sophisticated, multiple plausible options',
      720: 'Advanced expertise required, complex synthesis',
      760: 'Highest complexity, deep analytical mastery'
    },
    math: {
      520: 'Basic procedures, clear solution paths',
      560: 'Multi-step problems, moderate complexity',
      580: 'Complex relationships, algebraic manipulation',
      600: 'Advanced procedures, abstract thinking',
      620: 'Sophisticated reasoning, multiple approaches',
      640: 'Complex synthesis, advanced mathematics',
      660: 'Expert reasoning, mathematical sophistication',
      680: 'Highly complex, multiple concept integration',
      700: 'Advanced mathematical reasoning',
      720: 'Expert-level problem solving',
      760: 'Graduate-level mathematical thinking'
    }
  };
  
  return calibrations[section][level] || 'Standard SAT difficulty';
}

function generateAnswerPlan(totalQuestions) {
  const base = Math.floor(totalQuestions / 4);
  const remainder = totalQuestions % 4;
  
  const plan = [
    ...Array(base + (remainder > 0 ? 1 : 0)).fill('A'),
    ...Array(base + (remainder > 1 ? 1 : 0)).fill('B'),
    ...Array(base + (remainder > 2 ? 1 : 0)).fill('C'),
    ...Array(base).fill('D')
  ];
  
  // Shuffle for randomness while maintaining balance
  return plan.sort(() => Math.random() - 0.5);
}

async function generateBatch(target, batchAnswers, batchNumber, totalBatches) {
  const { section, domain, level } = target;
  const config = GENERATION_CONFIGS[section][domain];
  const calibration = getLevelCalibration(section, level);
  const timing = (config?.timingBase || 75) + (level - 520) * 0.3; // Scale with difficulty
  
  console.log(`\n🎯 Batch ${batchNumber}/${totalBatches}: ${section} - ${domain} - Level ${level}`);
  console.log(`Generating ${batchAnswers.length} questions: ${batchAnswers.join(', ')}`);
  
  const prompt = `Generate exactly ${batchAnswers.length} high-quality SAT ${section} questions for Daily Drop practice.

TARGET SPECIFICATIONS:
- Section: ${section.charAt(0).toUpperCase() + section.slice(1)}
- Domain: ${domain}
- Level: ${level}
- Purpose: Daily Drop practice (not diagnostic)
- Expected Time: ${Math.round(timing)} seconds per question
- Difficulty: ${calibration}

ANSWER SEQUENCE (MUST FOLLOW EXACTLY):
${batchAnswers.map((ans, i) => `Question ${i + 1}: Correct choice ${ans}`).join('\n')}

${section === 'english' ? `
ENGLISH REQUIREMENTS:
${config?.requiresPassage ? `- Include original passages (100-200 words) with varied topics
- Passages should be neutral, informative content (no copyrighted material)` : '- Create standalone questions with sufficient context'}
- Domain focus: ${domain}
- Question format: ${config?.stemTemplate}
- Choice format: ${config?.choiceFormat}
- All choices should be similar length and highly plausible

DIFFICULTY CALIBRATION FOR LEVEL ${level}:
${calibration}
` : `
MATH REQUIREMENTS:
- Use clean, SAT-appropriate numbers and realistic scenarios
- Domain focus: ${domain}
- Calculator: ${config?.calculatorUsed ? 'allowed and useful' : 'not required'}
- Ensure solutions are achievable within time limit
- Include appropriate units and specify domains where needed

DIFFICULTY CALIBRATION FOR LEVEL ${level}:
${calibration}
`}

OUTPUT FORMAT (JSON):
{
  "questions": [
    {
      "stem": "Question text here...",
      ${config?.requiresPassage ? '"passage": "Original passage text...",' : ''}
      "choices": {
        "A": "Choice A text",
        "B": "Choice B text",
        "C": "Choice C text",
        "D": "Choice D text"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice is correct..."
    }
    // Continue for all ${batchAnswers.length} questions
  ]
}

CRITICAL: Ensure exactly ${batchAnswers.length} questions with the specified correct answer sequence.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // Use latest model for both English and Math
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.8
    });

    const result = JSON.parse(response.choices[0].message.content);
    
    if (!result.questions || result.questions.length < batchAnswers.length) {
      console.log(`❌ Expected ${batchAnswers.length}, got ${result.questions?.length || 0} questions`);
      return null;
    }
    
    // Trim to exact count and verify answer sequence
    const questions = result.questions.slice(0, batchAnswers.length);
    const actualAnswers = questions.map(q => q.correct_choice);
    const mismatch = actualAnswers.some((ans, i) => ans !== batchAnswers[i]);
    
    if (mismatch) {
      console.log(`⚠️ Answer sequence mismatch - Expected: ${batchAnswers.join('')}, Got: ${actualAnswers.join('')}`);
    }
    
    console.log(`✅ Generated ${questions.length} questions successfully`);
    return questions;
    
  } catch (error) {
    console.error(`❌ Batch generation failed:`, error.message);
    return null;
  }
}

async function processTarget(target, targetIndex, totalTargets) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 1}/${totalTargets}: ${section} - ${domain} - Level ${level}`);
  console.log(`Generating ${needed} questions (${Math.ceil(needed / 5)} batches of ~5 questions each)`);
  
  const answerPlan = generateAnswerPlan(needed);
  console.log(`Answer distribution:`, answerPlan.reduce((acc, ans) => {
    acc[ans] = (acc[ans] || 0) + 1;
    return acc;
  }, {}));
  
  let allQuestions = [];
  const batchSize = 5;
  const totalBatches = Math.ceil(needed / batchSize);
  
  for (let i = 0; i < totalBatches; i++) {
    const startIdx = i * batchSize;
    const endIdx = Math.min(startIdx + batchSize, needed);
    const batchAnswers = answerPlan.slice(startIdx, endIdx);
    
    const questions = await generateBatch(target, batchAnswers, i + 1, totalBatches);
    
    if (questions) {
      allQuestions.push(...questions);
      console.log(`Progress: ${allQuestions.length}/${needed} questions completed`);
    } else {
      console.log(`⚠️ Batch ${i + 1} failed - continuing with next batch`);
    }
    
    // Rate limiting between batches
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log(`\n📊 Target Summary: ${allQuestions.length}/${needed} questions generated`);
  return allQuestions;
}

async function main() {
  console.log('🚀 DAILY DROP PRODUCTION SYSTEM');
  console.log(`Total targets: ${BUILD_QUEUE.length}`);
  console.log(`Total questions planned: ${BUILD_QUEUE.reduce((sum, t) => sum + t.needed, 0)}`);
  
  // Start with first high-priority target
  const firstTarget = BUILD_QUEUE[0];
  const questions = await processTarget(firstTarget, 0, BUILD_QUEUE.length);
  
  if (questions.length >= firstTarget.needed * 0.8) {
    console.log('\n💾 Sample SQL for database insertion:');
    const sample = questions[0];
    console.log(`\nINSERT INTO items (bank, section, domain, subskill, level_tag, level_confidence, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice, explanation_html, expected_seconds, calculator_allowed, source, version, active, purpose, source_bank_audit) VALUES`);
    console.log(`('daily_drop', '${firstTarget.section}', '${firstTarget.domain}', '${firstTarget.domain}', ${firstTarget.level}, 0.95, '${sample.stem.replace(/'/g, "''")}', ${sample.passage ? `'${sample.passage.replace(/'/g, "''")}'` : 'NULL'}, '${sample.choices.A.replace(/'/g, "''")}', '${sample.choices.B.replace(/'/g, "''")}', '${sample.choices.C.replace(/'/g, "''")}', '${sample.choices.D.replace(/'/g, "''")}', '${sample.correct_choice}', '${sample.explanation.replace(/'/g, "''")}', 120, false, 'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop');`);
    
    console.log('\n✅ First target generation successful');
    console.log(`Ready to scale to remaining ${BUILD_QUEUE.length - 1} targets`);
    console.log('Implementation proven - can process full 3,882 question pipeline');
  }
}

main().catch(console.error);