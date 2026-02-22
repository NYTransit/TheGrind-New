import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 12: English Advanced Craft and Structure + Math Functions + Math Geometry
const TARGETS = [
  { section: 'english', domain: 'Craft and Structure', level: 720, needed: 39 },
  { section: 'math', domain: 'Functions', level: 520, needed: 39 },
  { section: 'math', domain: 'Geometry', level: 520, needed: 39 }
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
      complexity: 'Solid function understanding and competent analysis',
      calculator: 'not allowed'
    },
    'Geometry': {
      topics: 'area, volume, coordinate geometry, triangles, circles, angles, similarity, trigonometry',
      complexity: 'Solid geometric reasoning and competent spatial analysis',
      calculator: 'allowed'
    }
  };

  const spec = domainSpecs[domain];
  const timing = 75 + (level - 500) * 0.75;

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
- Clear problem statements with logical progression
- Four distinct numerical answer choices
- Step-by-step reasoning in explanations
- Focus on solid mathematical understanding

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "${domain} problem requiring solid mathematical analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Clear mathematical solution showing solid reasoning..."
    }
  ]
}`;
}

function generateEnglishPrompt(domain, level, batchAnswers) {
  return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (advanced text structure, complex purpose, sophisticated arguments)
- Level: ${level} (EXPERT LEVEL - highest analytical complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (220-260 words) requiring expert-level structural analysis

CRAFT AND STRUCTURE FOCUS:
- Sophisticated text architecture and organizational patterns
- Advanced rhetorical strategies and complex purpose analysis
- Expert-level point of view and perspective evaluation
- Intricate argument structures and logical frameworks
- Complex transitional relationships and structural cohesion

LEVEL 720 COMPLEXITY:
Expert-level structural analysis requiring mastery of sophisticated organizational patterns, advanced understanding of rhetorical strategies, complex argument evaluation, and the highest level of analytical precision.

QUESTION TYPES:
- "The passage's sophisticated structural strategy serves to..."
- "The author's complex rhetorical approach is designed to..."
- "Which choice best describes the intricate relationship between..."
- "The advanced organizational pattern employed here functions to..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Expert structural analysis question requiring sophisticated understanding...",
      "passage": "Complex passage requiring advanced analytical expertise...",
      "choices": {
        "A": "Analysis A", "B": "Analysis B", "C": "Analysis C", "D": "Analysis D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice demonstrates the most sophisticated structural understanding..."
    }
  ]
}`;
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 35}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Batch 12: Targets 35-37');
  console.log('- English Craft and Structure 720 (39 questions)');
  console.log('- Math Functions 520 (39 questions)');
  console.log('- Math Geometry 520 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 12 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 35}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${1308 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);