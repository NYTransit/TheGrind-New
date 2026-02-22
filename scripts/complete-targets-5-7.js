import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function generateBatch(domain, level, batchAnswers, difficulty) {
  const requiresPassage = domain === 'Information and Ideas';
  
  const prompt = `Generate exactly ${batchAnswers.length} high-quality SAT English ${domain} questions for Daily Drop practice.

TARGET: ${domain} - Level ${level}
ANSWER SEQUENCE: ${batchAnswers.join(', ')}
DIFFICULTY: ${difficulty}

${requiresPassage ? `
PASSAGE FORMAT:
- Include original passages (150-200 words)
- Use sophisticated topics for Level ${level}
- Focus on main ideas, inferences, supporting details

QUESTION STEMS:
- "According to the passage"
- "The passage suggests that" 
- "Which statement best summarizes"
` : `
ORGANIZATION FORMAT:
- Standalone questions about structural choices
- Focus on transitions, sequencing, logical flow
- ${level >= 700 ? 'Advanced organizational principles' : 'Clear organizational patterns'}

QUESTION STEMS:
- "Which choice provides the most logical introduction"
- "Which choice best maintains the flow"
- "To improve the organization"
`}

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Question text...",
      ${requiresPassage ? '"passage": "Passage text...",' : ''}
      "choices": {
        "A": "Choice A", "B": "Choice B", "C": "Choice C", "D": "Choice D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why correct..."
    }
  ]
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

async function processTarget(domain, level, needed) {
  console.log(`\n🚀 Generating ${domain} - Level ${level} (${needed} questions)`);
  
  // Generate balanced answer distribution
  const base = Math.floor(needed / 4);
  const remainder = needed % 4;
  const answerPlan = [
    ...Array(base + (remainder > 0 ? 1 : 0)).fill('A'),
    ...Array(base + (remainder > 1 ? 1 : 0)).fill('B'),
    ...Array(base + (remainder > 2 ? 1 : 0)).fill('C'),
    ...Array(base).fill('D')
  ].sort(() => Math.random() - 0.5);
  
  const difficulty = level >= 700 ? 'Advanced complexity, expert analysis' : 'Moderate complexity';
  let allQuestions = [];
  
  // Process in batches of 6
  for (let i = 0; i < needed; i += 6) {
    const batchAnswers = answerPlan.slice(i, i + 6);
    console.log(`Batch ${Math.floor(i/6) + 1}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateBatch(domain, level, batchAnswers, difficulty);
      allQuestions.push(...questions);
      console.log(`Generated ${questions.length}, Total: ${allQuestions.length}/${needed}`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch failed: ${error.message}`);
    }
  }
  
  return allQuestions;
}

async function main() {
  console.log('🎯 Completing Targets 5-7');
  
  const targets = [
    { domain: 'Information and Ideas', level: 760, needed: 39 },
    { domain: 'Organization', level: 520, needed: 39 },  
    { domain: 'Organization', level: 720, needed: 39 }
  ];
  
  let totalGenerated = 0;
  
  for (const target of targets) {
    const questions = await processTarget(target.domain, target.level, target.needed);
    totalGenerated += questions.length;
    
    console.log(`✅ ${target.domain} ${target.level}: ${questions.length}/${target.needed} questions\n`);
  }
  
  console.log(`🎉 Targets 5-7 Complete: ${totalGenerated}/117 total questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);