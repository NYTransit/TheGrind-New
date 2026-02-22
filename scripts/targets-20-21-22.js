import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 7: Math Functions + English Information/Ideas + Math Geometry
const TARGETS = [
  { section: 'math', domain: 'Functions', level: 680, needed: 39 },
  { section: 'english', domain: 'Information and Ideas', level: 520, needed: 39 },
  { section: 'math', domain: 'Geometry', level: 660, needed: 39 }
];

async function generateBatch(target, batchAnswers) {
  const { section, domain, level } = target;
  
  console.log(`Generating ${batchAnswers.length}: ${batchAnswers.join(', ')}`);
  
  const prompt = section === 'math' ? 
    generateMathPrompt(domain, level, batchAnswers) :
    generateEnglishPrompt(domain, level, batchAnswers);

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.7
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

function generateMathPrompt(domain, level, batchAnswers) {
  const domainSpecs = {
    'Functions': {
      topics: 'function notation, domain/range, composition, transformations, modeling, inverse functions',
      complexity: level >= 650 ? 'Advanced function analysis, complex transformations and compositions' : 'Complex function relationships',
      calculator: 'not allowed'
    },
    'Geometry': {
      topics: 'area, volume, coordinate geometry, triangles, circles, angles, similarity, trigonometry',
      complexity: level >= 650 ? 'Advanced geometric analysis, complex coordinate geometry, sophisticated proofs' : 'Complex geometric relationships',
      calculator: 'allowed'
    }
  };

  const spec = domainSpecs[domain];
  const timing = 85 + (level - 500) * 0.8;

  return `Generate exactly ${batchAnswers.length} SAT Math ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (${spec.topics})
- Level: ${level}
- Answer sequence: ${batchAnswers.join(', ')}
- Expected time: ${Math.round(timing)} seconds per question
- Calculator: ${spec.calculator}

COMPLEXITY: ${spec.complexity}

MATH FORMAT:
- Use clean, manageable numbers for calculations
- Clear problem statements with precise mathematical language
- Four distinct numerical or algebraic answer choices
- Step-by-step logical reasoning in explanations
- Focus on advanced mathematical concepts and problem-solving

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "${domain} problem requiring advanced analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Detailed mathematical solution showing advanced reasoning..."
    }
  ]
}`;
}

function generateEnglishPrompt(domain, level, batchAnswers) {
  return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain}
- Level: ${level} (main ideas, supporting details, inferences)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (140-180 words) for analysis

INFORMATION AND IDEAS FOCUS:
- Main ideas and central themes
- Supporting details and evidence
- Inferences and implications
- Author's purpose and perspective
- Comprehensive passage analysis

LEVEL 520 COMPLEXITY:
Moderate complexity requiring solid reading comprehension, clear inference skills, and understanding of main ideas with supporting details.

QUESTION TYPES:
- "According to the passage..."
- "The passage suggests that..."
- "Which statement best summarizes..."
- "The author's main point is..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Comprehension question about the passage...",
      "passage": "Informative passage requiring solid analysis...",
      "choices": {
        "A": "Analysis A", "B": "Analysis B", "C": "Analysis C", "D": "Analysis D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice best captures the passage's main ideas or details..."
    }
  ]
}`;
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 20}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
      
      await new Promise(resolve => setTimeout(resolve, 1700));
    } catch (error) {
      console.error(`Batch failed: ${error.message}`);
    }
  }
  
  console.log(`✅ ${section.toUpperCase()} ${domain} ${level}: ${allQuestions.length}/${needed} questions`);
  return allQuestions;
}

async function main() {
  console.log('🎯 Processing Batch 7: Targets 20-22');
  console.log('- Math Functions 680 (39 questions)');
  console.log('- English Information and Ideas 520 (39 questions)');
  console.log('- Math Geometry 660 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 7 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 20}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${735 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);