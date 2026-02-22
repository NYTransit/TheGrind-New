import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Next 3 targets from priority queue
const TARGETS = [
  { section: 'english', domain: 'Information and Ideas', level: 760, needed: 39 },
  { section: 'english', domain: 'Organization', level: 520, needed: 39 },
  { section: 'english', domain: 'Organization', level: 720, needed: 39 }
];

const CONFIGS = {
  'Information and Ideas': {
    requiresPassage: true,
    description: 'Questions about main ideas, supporting details, inferences, and comprehensive analysis',
    difficulty760: 'Highest complexity; deep synthesis from multiple passage sections, expert-level inference'
  },
  'Organization': {
    requiresPassage: false,
    description: 'Questions about logical sequence, transitions, and structural organization',
    difficulty520: 'Basic sequencing, straightforward transitions, clear organizational patterns',
    difficulty720: 'Complex structural analysis, sophisticated transitions, advanced organizational principles'
  }
};

function generateAnswerPlan(total) {
  const base = Math.floor(total / 4);
  const remainder = total % 4;
  return [
    ...Array(base + (remainder > 0 ? 1 : 0)).fill('A'),
    ...Array(base + (remainder > 1 ? 1 : 0)).fill('B'),
    ...Array(base + (remainder > 2 ? 1 : 0)).fill('C'),
    ...Array(base).fill('D')
  ].sort(() => Math.random() - 0.5);
}

async function generateBatch(target, batchAnswers, batchNum, totalBatches) {
  const { section, domain, level } = target;
  const config = CONFIGS[domain];
  const difficultyKey = `difficulty${level}`;
  const calibration = config[difficultyKey] || `Level ${level} complexity`;
  const timing = 60 + (level - 520) * 0.5;
  
  console.log(`\n🎯 Batch ${batchNum}/${totalBatches}: ${domain} - Level ${level}`);
  console.log(`Generating ${batchAnswers.length} questions: ${batchAnswers.join(', ')}`);
  
  const prompt = `Generate exactly ${batchAnswers.length} high-quality SAT English ${domain} questions for Daily Drop practice.

TARGET SPECIFICATIONS:
- Domain: ${domain}
- Level: ${level}
- Purpose: Daily Drop practice
- Expected Time: ${Math.round(timing)} seconds per question
- Difficulty: ${calibration}

ANSWER SEQUENCE (MUST FOLLOW EXACTLY):
${batchAnswers.map((ans, i) => `Question ${i + 1}: Correct choice ${ans}`).join('\n')}

DOMAIN FOCUS: ${config.description}

${config.requiresPassage ? `
PASSAGE REQUIREMENTS:
- Include original passages (120-220 words)
${level === 760 ? '- Use highly sophisticated topics requiring expert analysis' : ''}
- Varied subjects: ${level >= 700 ? 'complex philosophy, advanced science, nuanced literature' : 'science, history, social issues'}
- No copyrighted content

QUESTION FORMAT:
${domain === 'Information and Ideas' ? 
  '- Focus on main ideas, inferences, supporting details, comprehensive analysis' :
  '- Focus on passage structure, organizational patterns, logical flow'}
` : `
STANDALONE QUESTION FORMAT:
- Provide context within questions about organizational choices
- Focus on transitions, sequencing, and structural effectiveness
${level >= 700 ? '- Advanced organizational principles and complex structural analysis' : '- Clear organizational patterns and straightforward transitions'}
`}

DIFFICULTY CALIBRATION FOR LEVEL ${level}:
${calibration}

OUTPUT FORMAT (JSON):
{
  "questions": [
    {
      "stem": "Question text here...",
      ${config.requiresPassage ? '"passage": "Original passage text...",' : ''}
      "choices": {
        "A": "Choice A text",
        "B": "Choice B text",
        "C": "Choice C text", 
        "D": "Choice D text"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Detailed explanation..."
    }
  ]
}

Generate exactly ${batchAnswers.length} questions with the specified answer sequence.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.8
    });

    const result = JSON.parse(response.choices[0].message.content);
    
    if (!result.questions || result.questions.length < batchAnswers.length) {
      console.log(`❌ Expected ${batchAnswers.length}, got ${result.questions?.length || 0}`);
      return null;
    }
    
    const questions = result.questions.slice(0, batchAnswers.length);
    console.log(`✅ Generated ${questions.length} questions`);
    return questions;
    
  } catch (error) {
    console.error(`❌ Generation failed:`, error.message);
    return null;
  }
}

async function processTarget(target, targetIndex) {
  const { domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 1}/3: ${domain} - Level ${level}`);
  console.log(`Generating ${needed} questions`);
  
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
    const batchAnswers = answerPlan.slice(startIdx, startIdx + batchSize);
    
    const questions = await generateBatch(target, batchAnswers, i + 1, totalBatches);
    
    if (questions) {
      allQuestions.push(...questions);
      console.log(`Progress: ${allQuestions.length}/${needed} questions`);
    }
    
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log(`\n📊 ${domain} Summary: ${allQuestions.length}/${needed} questions generated`);
  return allQuestions;
}

async function main() {
  console.log('🚀 Processing Targets 5-7: Next 3 Priority Targets');
  console.log(`Total: ${TARGETS.reduce((sum, t) => sum + t.needed, 0)} questions\n`);
  
  let results = [];
  
  for (let i = 0; i < TARGETS.length; i++) {
    const questions = await processTarget(TARGETS[i], i);
    results.push({
      target: TARGETS[i],
      questions: questions.length,
      success: questions.length >= TARGETS[i].needed * 0.8
    });
    
    if (i < TARGETS.length - 1) {
      console.log('\n⏸️ Brief pause before next target...');
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  
  console.log('\n🎉 Targets 5-7 Complete:');
  results.forEach((r, i) => {
    console.log(`Target ${i + 1}: ${r.target.domain} ${r.target.level} - ${r.questions}/${r.target.needed} (${r.success ? '✅' : '⚠️'})`);
  });
  
  const totalGenerated = results.reduce((sum, r) => sum + r.questions, 0);
  console.log(`\nTotal: ${totalGenerated}/117 questions`);
  console.log('Ready for database insertion and next batch');
}

main().catch(console.error);