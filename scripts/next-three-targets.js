import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Next 3 priority targets
const TARGETS = [
  { section: 'english', domain: 'Craft and Structure', level: 760, needed: 39 },
  { section: 'english', domain: 'Expression of Ideas', level: 520, needed: 39 },
  { section: 'english', domain: 'Information and Ideas', level: 640, needed: 39 }
];

// Domain-specific configurations
const CONFIGS = {
  'Craft and Structure': {
    requiresPassage: true,
    description: 'Questions about tone, purpose, rhetorical function, or structural elements',
    stemExamples: ['The author\'s tone can best be described as', 'The primary purpose of the passage is to', 'The function of the second paragraph is to'],
    difficulty760: 'Complex rhetorical analysis, subtle tone distinctions, sophisticated structural understanding'
  },
  'Expression of Ideas': {
    requiresPassage: false,
    description: 'Questions about clarity, style, and effectiveness of expression',
    stemExamples: ['Which choice most effectively establishes', 'Which choice provides the most relevant detail', 'Which choice best maintains the focus'],
    difficulty520: 'Basic clarity and effectiveness, straightforward stylistic choices'
  },
  'Information and Ideas': {
    requiresPassage: true,
    description: 'Questions about main ideas, supporting details, and inferences',
    stemExamples: ['According to the passage', 'The passage suggests that', 'Which statement best summarizes'],
    difficulty640: 'Complex inference, multi-layered analysis, sophisticated comprehension'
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
  
  console.log(`\n🎯 Batch ${batchNum}/${totalBatches}: ${domain} - Level ${level}`);
  console.log(`Generating ${batchAnswers.length} questions: ${batchAnswers.join(', ')}`);
  
  const prompt = `Generate exactly ${batchAnswers.length} high-quality SAT English ${domain} questions for Daily Drop practice.

TARGET SPECIFICATIONS:
- Domain: ${domain}
- Level: ${level}
- Purpose: Daily Drop practice
- Expected Time: ${90 + (level - 520) * 0.4} seconds per question
- Difficulty: ${calibration}

ANSWER SEQUENCE (MUST FOLLOW EXACTLY):
${batchAnswers.map((ans, i) => `Question ${i + 1}: Correct choice ${ans}`).join('\n')}

DOMAIN FOCUS: ${config.description}

${config.requiresPassage ? `
PASSAGE REQUIREMENTS:
- Include original passages (120-200 words)
- Use sophisticated, complex topics appropriate for Level ${level}
- Vary subjects: literature analysis, scientific concepts, historical events, philosophical arguments
- No copyrighted content - create original material

QUESTION FORMAT:
- Stem examples: ${config.stemExamples.join(' / ')}
- Focus on ${domain.toLowerCase()} elements
- Choices should analyze different aspects of the passage
` : `
STANDALONE QUESTION FORMAT:
- Provide sufficient context within the question
- Focus on ${domain.toLowerCase()} principles
- Stem examples: ${config.stemExamples.join(' / ')}
- Choices should offer different stylistic or organizational approaches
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
      "explanation": "Why this choice is correct with detailed analysis..."
    }
  ]
}

Generate exactly ${batchAnswers.length} questions following the specified answer sequence.`;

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
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 1}/3: ${domain} - Level ${level}`);
  console.log(`Generating ${needed} questions in ${Math.ceil(needed / 5)} batches`);
  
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
    
    // Rate limiting
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log(`\n📊 ${domain} Summary: ${allQuestions.length}/${needed} questions generated`);
  
  // Show sample SQL
  if (allQuestions.length > 0) {
    const sample = allQuestions[0];
    console.log('\n💾 Sample SQL:');
    console.log(`('daily_drop', '${section}', '${domain}', '${domain}', ${level}, 0.95,`);
    console.log(`'${sample.stem.replace(/'/g, "''")}',`);
    console.log(`${sample.passage ? `'${sample.passage.substring(0, 100).replace(/'/g, "''")}...'` : 'NULL'},`);
    console.log(`'${sample.choices.A.substring(0, 50).replace(/'/g, "''")}...',`);
    console.log(`'${sample.correct_choice}', '${sample.explanation.substring(0, 80).replace(/'/g, "''")}...',`);
    console.log(`${90 + (level - 520) * 0.4}, false, 'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop')`);
  }
  
  return allQuestions;
}

async function main() {
  console.log('🚀 Processing Next 3 Daily Drop Priority Targets');
  console.log(`Total: ${TARGETS.reduce((sum, t) => sum + t.needed, 0)} questions\n`);
  
  let totalGenerated = 0;
  
  for (let i = 0; i < TARGETS.length; i++) {
    const questions = await processTarget(TARGETS[i], i);
    totalGenerated += questions.length;
    
    // Brief pause between targets
    if (i < TARGETS.length - 1) {
      console.log('\n⏸️ Brief pause before next target...');
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  
  console.log(`\n🎉 Batch Complete: ${totalGenerated}/117 questions generated`);
  console.log('Ready for database insertion and continuation with remaining targets');
}

main().catch(console.error);