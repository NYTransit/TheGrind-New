import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 11: Math Advanced Math + English Advanced Information/Ideas + Math Problem Solving
const TARGETS = [
  { section: 'math', domain: 'Advanced Math', level: 520, needed: 39 },
  { section: 'english', domain: 'Information and Ideas', level: 720, needed: 39 },
  { section: 'math', domain: 'Problem Solving', level: 520, needed: 39 }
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
    'Advanced Math': {
      topics: 'trigonometry, complex numbers, polynomials, logarithms, exponentials, sequences, series',
      complexity: level >= 600 ? 'Advanced mathematical concepts and sophisticated reasoning' : 'Solid advanced math understanding',
      calculator: 'not allowed'
    },
    'Problem Solving': {
      topics: 'ratios, proportions, percentages, unit conversions, data interpretation, statistics, probability',
      complexity: level >= 600 ? 'Complex multi-step problem solving' : 'Solid problem-solving strategies',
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
- Focus on solid mathematical understanding and problem-solving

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
- Domain: ${domain} (advanced main ideas, complex inferences, sophisticated analysis)
- Level: ${level} (EXPERT LEVEL - highest analytical complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (200-250 words) requiring expert-level analysis

INFORMATION AND IDEAS FOCUS:
- Sophisticated main ideas and central themes
- Complex supporting details and evidence relationships
- Advanced inferences and implications
- Expert-level author's purpose and perspective analysis
- Nuanced passage interpretation and synthesis

LEVEL 720 COMPLEXITY:
Expert-level reading comprehension requiring mastery of sophisticated analytical skills, advanced inference capabilities, complex textual relationships, and the highest level of interpretive precision.

QUESTION TYPES:
- "The passage's most sophisticated argument suggests..."
- "The author's nuanced perspective on [topic] is best characterized as..."
- "Which choice provides the most compelling evidence for..."
- "The complex relationship between [concepts] implies..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Expert-level comprehension question requiring sophisticated analysis...",
      "passage": "Complex passage requiring advanced analytical skills...",
      "choices": {
        "A": "Analysis A", "B": "Analysis B", "C": "Analysis C", "D": "Analysis D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice demonstrates the most sophisticated understanding..."
    }
  ]
}`;
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 32}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Batch 11: Targets 32-34');
  console.log('- Math Advanced Math 520 (39 questions)');
  console.log('- English Information and Ideas 720 (39 questions)');
  console.log('- Math Problem Solving 520 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 11 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 32}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${1197 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);