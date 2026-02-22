import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Top priority targets from the Daily Drop build list
const PRIORITY_TARGETS = [
  // Largest deficits first (39 questions each)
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
  { section: 'math', domain: 'Functions', level: 620, needed: 39 }
];

// Domain-specific generation configs
const DOMAIN_CONFIGS = {
  english: {
    'Command of Evidence': {
      description: 'Questions asking which choice provides the best evidence for a claim',
      stem_pattern: 'Which choice provides the best evidence for...',
      requires_passage: true,
      timing: { 500: 60, 560: 75, 640: 90, 720: 105, 760: 120 }
    },
    'Craft and Structure': {
      description: 'Questions about tone, purpose, rhetorical function, or structural elements',
      stem_pattern: 'The author\'s tone/purpose/function...',
      requires_passage: true,
      timing: { 520: 60, 680: 90, 700: 90, 760: 120 }
    },
    'Words in Context': {
      description: 'Questions about word meaning based on context',
      stem_pattern: 'As used in the passage, [word] most nearly means...',
      requires_passage: true,
      timing: { 520: 45, 560: 60, 640: 75, 680: 90 }
    },
    'Expression of Ideas': {
      description: 'Questions about clarity, style, and effectiveness of expression',
      stem_pattern: 'Which choice most effectively...',
      requires_passage: false,
      timing: { 520: 60, 620: 75, 700: 90 }
    },
    'Information and Ideas': {
      description: 'Questions about main ideas, supporting details, and inferences',
      stem_pattern: 'The main idea/According to the passage...',
      requires_passage: true,
      timing: { 520: 60, 640: 90, 680: 90, 700: 105, 760: 120 }
    },
    'Organization': {
      description: 'Questions about logical sequence and transitions',
      stem_pattern: 'Which choice provides the most logical introduction/transition...',
      requires_passage: false,
      timing: { 520: 60, 720: 105 }
    },
    'Standard English Conventions': {
      description: 'Grammar, usage, punctuation, and sentence structure',
      stem_pattern: 'Which choice corrects the error/Which is grammatically correct...',
      requires_passage: false,
      timing: { 520: 45, 640: 60, 680: 75, 700: 90, 720: 105 }
    }
  },
  math: {
    'Advanced Math': {
      description: 'Polynomial operations, rational expressions, radicals, exponential and logarithmic functions',
      timing: { 520: 90, 540: 90, 560: 105, 580: 105, 600: 120, 620: 120, 640: 135, 660: 135, 700: 150 }
    },
    'Functions': {
      description: 'Function notation, evaluation, domain/range, transformations',
      timing: { 520: 75, 540: 90, 560: 90, 580: 105, 600: 105, 620: 120, 660: 135, 680: 135, 700: 150 }
    }
  }
};

function getDifficultyCalibration(section, level) {
  const calibrations = {
    english: {
      500: 'Direct evidence, basic inference, single sentence fixes',
      520: 'Straightforward comprehension, clear grammar rules',
      540: 'Moderate inference, simple multi-clause grammar',
      560: 'Subtle inference, moderate complexity',
      580: 'Complex inference, nuanced distractors',
      600: 'Multi-sentence synthesis, advanced grammar',
      620: 'Dense prose analysis, sophisticated reasoning',
      640: 'Complex synthesis, advanced inference',
      660: 'Sophisticated analysis, subtle distinctions',
      680: 'Advanced literary analysis, complex reasoning',
      700: 'Nuanced interpretation, multiple plausible options',
      720: 'Highly sophisticated analysis, expert-level reasoning',
      740: 'Most sophisticated; multiple plausible but one clearly best',
      760: 'Highest complexity; requires deep analytical skills'
    },
    math: {
      520: 'Basic operations, straightforward applications',
      540: 'Standard procedures, clear solution paths',
      560: 'Multi-step problems, moderate complexity',
      580: 'Complex multi-step, some algebraic manipulation',
      600: 'Advanced procedures, complex relationships',
      620: 'Sophisticated problem-solving, multiple approaches',
      640: 'Complex reasoning, abstract thinking required',
      660: 'Advanced mathematical reasoning, synthesis',
      680: 'Highly complex, multiple mathematical concepts',
      700: 'Expert-level reasoning, sophisticated analysis',
      720: 'Most complex reasoning, advanced synthesis',
      740: 'Highest mathematical sophistication',
      760: 'Graduate-level reasoning, complex abstractions'
    }
  };
  
  return calibrations[section][level] || 'Standard SAT difficulty';
}

async function generateBatch(target, batchSize = 50) {
  const { section, domain, level, needed } = target;
  const actualBatchSize = Math.min(batchSize, needed);
  
  console.log(`\n🎯 Generating ${actualBatchSize} questions: ${section} - ${domain} - Level ${level}`);
  
  // Create balanced answer distribution
  const answersPerChoice = Math.floor(actualBatchSize / 4);
  const remainder = actualBatchSize % 4;
  const answerPlan = [
    ...Array(answersPerChoice + (remainder > 0 ? 1 : 0)).fill('A'),
    ...Array(answersPerChoice + (remainder > 1 ? 1 : 0)).fill('B'),
    ...Array(answersPerChoice + (remainder > 2 ? 1 : 0)).fill('C'),
    ...Array(answersPerChoice).fill('D')
  ].sort(() => Math.random() - 0.5); // Randomize order
  
  const config = DOMAIN_CONFIGS[section][domain];
  const difficulty = getDifficultyCalibration(section, level);
  const timing = config?.timing?.[level] || (section === 'english' ? 75 : 105);
  
  const prompt = `Generate exactly ${actualBatchSize} high-quality SAT ${section} questions for Daily Drop practice.

SPECIFICATIONS:
- Section: ${section.charAt(0).toUpperCase() + section.slice(1)}
- Domain: ${domain}
- Level: ${level}
- Purpose: Daily Drop practice (not diagnostic)
- Difficulty: ${difficulty}
- Expected Time: ${timing} seconds per question
${config?.description ? `- Focus: ${config.description}` : ''}

REQUIREMENTS:
- Create exactly ${actualBatchSize} unique questions
- Each question must have exactly 4 choices (A, B, C, D)
- Follow this exact correct answer sequence: ${answerPlan.join(', ')}
- ${config?.requires_passage ? 'Include original passages (90-200 words) with varied topics' : 'Create standalone questions with context as needed'}
- All choices should be similar length and plausible
- Comprehensive explanations for correct choice and why each wrong choice is incorrect

CONTENT GUIDELINES:
${section === 'english' ? `
- Use original, neutral content (no copyrighted material)
- Vary passage topics: science, history, literature, social issues
- Ensure questions align with ${domain} standards
- Make distractors plausible but clearly incorrect upon analysis
` : `
- Use clean, SAT-appropriate numbers and scenarios
- Include units and domains where needed
- Calculator: ${['Geometry', 'Data and Statistics', 'Word Problems'].includes(domain) ? 'allowed' : 'not required'}
- Ensure solutions are solvable within time limit
`}

DIFFICULTY CALIBRATION FOR LEVEL ${level}:
${difficulty}

OUTPUT FORMAT (JSON):
{
  "questions": [
    {
      "stem": "Question text here...",
      ${config?.requires_passage ? '"passage": "Passage text here...",' : ''}
      "choices": {
        "A": "Choice A text",
        "B": "Choice B text", 
        "C": "Choice C text",
        "D": "Choice D text"
      },
      "correct_choice": "${answerPlan[0]}",
      "explanations": {
        "correct": "Why this choice is correct...",
        "A_wrong": "Why A is wrong...",
        "B_wrong": "Why B is wrong...",
        "C_wrong": "Why C is wrong...",
        "D_wrong": "Why D is wrong..."
      },
      "metadata": {
        "estimated_time_sec": ${timing},
        "difficulty_tag": "${level >= 700 ? 'hard' : level >= 600 ? 'medium' : 'easy'}",
        "calculator_allowed": ${section === 'math' && ['Geometry', 'Data and Statistics', 'Word Problems'].includes(domain)}
      }
    }
    // ... repeat for all ${actualBatchSize} questions
  ]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: section === 'english' ? "gpt-4o" : "gpt-4o", // Use gpt-4o for both for consistency
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.7
    });

    const result = JSON.parse(response.choices[0].message.content);
    
    if (!result.questions || result.questions.length !== actualBatchSize) {
      throw new Error(`Expected ${actualBatchSize} questions, got ${result.questions?.length || 0}`);
    }
    
    console.log(`✅ Generated ${result.questions.length} questions successfully`);
    return result.questions;
    
  } catch (error) {
    console.error(`❌ Error generating batch:`, error.message);
    return null;
  }
}

async function startDailyDropGeneration() {
  console.log('🚀 Starting Daily Drop Question Generation');
  console.log('Target: 3,882 total questions (English: 1,690, Math: 2,192)');
  console.log('Working on highest priority targets first...\n');
  
  // Start with first high-priority target
  const firstTarget = PRIORITY_TARGETS[0];
  console.log('Starting with highest priority target:');
  console.log(`${firstTarget.section} - ${firstTarget.domain} - Level ${firstTarget.level} (${firstTarget.needed} needed)`);
  
  const questions = await generateBatch(firstTarget, 10); // Start with small batch for testing
  
  if (questions) {
    console.log('\n📋 Sample Question Generated:');
    const sample = questions[0];
    console.log(`Stem: ${sample.stem}`);
    if (sample.passage) console.log(`Passage: ${sample.passage.substring(0, 100)}...`);
    console.log(`Choices: A) ${sample.choices.A.substring(0, 50)}...`);
    console.log(`Correct: ${sample.correct_choice}`);
    console.log(`Timing: ${sample.metadata.estimated_time_sec}s`);
    
    // Show SQL format for insertion
    console.log('\n💾 SQL Format (first question):');
    const sql = `INSERT INTO items (
  bank, section, domain, subskill, level_tag, level_confidence,
  stem_html, passage_html, choice_a, choice_b, choice_c, choice_d,
  correct_choice, explanation_html, expected_seconds, calculator_allowed,
  source, version, active, purpose, source_bank_audit
) VALUES (
'daily_drop', '${firstTarget.section}', '${firstTarget.domain}', '${firstTarget.domain}', ${firstTarget.level}, 0.95,
'${sample.stem.replace(/'/g, "''")}',
${sample.passage ? `'${sample.passage.replace(/'/g, "''")}'` : 'NULL'},
'${sample.choices.A.replace(/'/g, "''")}',
'${sample.choices.B.replace(/'/g, "''")}',
'${sample.choices.C.replace(/'/g, "''")}',
'${sample.choices.D.replace(/'/g, "''")}',
'${sample.correct_choice}',
'Correct: ${sample.explanations.correct.replace(/'/g, "''")}',
${sample.metadata.estimated_time_sec}, ${sample.metadata.calculator_allowed},
'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop'
);`;
    console.log(sql);
    
    console.log('\n🎯 Ready to scale up generation and database insertion.');
    console.log('Next steps: Process full batches of 50 questions per target.');
  }
}

startDailyDropGeneration().catch(console.error);