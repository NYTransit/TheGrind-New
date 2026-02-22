import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Next 3 targets: English grammar + vocabulary
const TARGETS = [
  { section: 'english', domain: 'Standard English Conventions', level: 720, needed: 39 },
  { section: 'english', domain: 'Words in Context', level: 560, needed: 39 },
  { section: 'english', domain: 'Words in Context', level: 640, needed: 39 }
];

const CONFIGS = {
  'Standard English Conventions': {
    requiresPassage: false,
    description: 'Grammar, usage, punctuation, and sentence structure',
    difficulty720: 'Advanced grammar rules, complex sentence structures, sophisticated usage'
  },
  'Words in Context': {
    requiresPassage: true,
    description: 'Word meaning based on context, vocabulary in passages',
    difficulty560: 'Moderate context clues, multiple plausible meanings',
    difficulty640: 'Complex context analysis, sophisticated vocabulary'
  }
};

async function generateBatch(target, batchAnswers) {
  const { domain, level } = target;
  const config = CONFIGS[domain];
  const difficultyKey = `difficulty${level}`;
  const calibration = config[difficultyKey];
  
  console.log(`Generating ${batchAnswers.length}: ${batchAnswers.join(', ')}`);
  
  const prompt = `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain}
- Level: ${level} 
- Answer sequence: ${batchAnswers.join(', ')}
- Purpose: Daily Drop practice
- Difficulty: ${calibration}

${domain === 'Standard English Conventions' ? `
GRAMMAR FOCUS:
- Advanced grammar rules and complex sentence structures
- Sophisticated usage, punctuation, and syntax
- Error identification and correction
- Question types: "Which choice corrects the error?", "Which is grammatically correct?"
- Standalone format with context sentences provided

LEVEL 720 COMPLEXITY:
Advanced grammar requiring expert knowledge of rules, complex constructions, sophisticated punctuation usage.
` : `
VOCABULARY FOCUS:
- Word meaning based on surrounding context
- Include passages (100-150 words) with target vocabulary
- Question format: "As used in the passage, [word] most nearly means..."
- ${level === 640 ? 'Complex passages requiring sophisticated analysis' : 'Moderate complexity with clear context clues'}

LEVEL ${level} COMPLEXITY:
${calibration}
`}

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Question text...",
      ${config.requiresPassage ? '"passage": "Passage with target word...",' : ''}
      "choices": {
        "A": "Option A", "B": "Option B", "C": "Option C", "D": "Option D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why correct..."
    }
  ]
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.7
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

async function processTarget(target, targetIndex) {
  const { domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 8}: ${domain} - Level ${level}`);
  
  // Generate balanced distribution
  const base = Math.floor(needed / 4);
  const remainder = needed % 4;
  const answerPlan = [
    ...Array(base + (remainder > 0 ? 1 : 0)).fill('A'),
    ...Array(base + (remainder > 1 ? 1 : 0)).fill('B'),
    ...Array(base + (remainder > 2 ? 1 : 0)).fill('C'),
    ...Array(base).fill('D')
  ].sort(() => Math.random() - 0.5);
  
  console.log(`Answer distribution:`, answerPlan.reduce((acc, ans) => {
    acc[ans] = (acc[ans] || 0) + 1; return acc;
  }, {}));
  
  let allQuestions = [];
  
  // Process in batches of 6
  for (let i = 0; i < needed; i += 6) {
    const batchAnswers = answerPlan.slice(i, i + 6);
    console.log(`\nBatch ${Math.floor(i/6) + 1}:`);
    
    try {
      const questions = await generateBatch(target, batchAnswers);
      allQuestions.push(...questions);
      console.log(`Total: ${allQuestions.length}/${needed}`);
      
      await new Promise(resolve => setTimeout(resolve, 1800));
    } catch (error) {
      console.error(`Batch failed: ${error.message}`);
    }
  }
  
  console.log(`✅ ${domain} ${level}: ${allQuestions.length}/${needed} questions`);
  return allQuestions;
}

async function main() {
  console.log('🎯 Processing Targets 8-10');
  console.log('- Standard English Conventions 720 (39 questions)');
  console.log('- Words in Context 560 (39 questions)');
  console.log('- Words in Context 640 (39 questions)');
  
  let totalGenerated = 0;
  const results = [];
  
  for (let i = 0; i < TARGETS.length; i++) {
    const questions = await processTarget(TARGETS[i], i);
    totalGenerated += questions.length;
    results.push({
      target: TARGETS[i],
      generated: questions.length,
      success: questions.length >= TARGETS[i].needed * 0.85
    });
    
    if (i < TARGETS.length - 1) {
      console.log('\n⏸️ Brief pause...');
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  
  console.log('\n🎉 Targets 8-10 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    console.log(`Target ${i + 8}: ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${268 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);