import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 8: Math Problem Solving + English Grammar + Math Algebra
const TARGETS = [
  { section: 'math', domain: 'Problem Solving', level: 620, needed: 39 },
  { section: 'english', domain: 'Standard English Conventions', level: 640, needed: 39 },
  { section: 'math', domain: 'Algebra', level: 640, needed: 39 }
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
    'Problem Solving': {
      topics: 'ratios, proportions, percentages, unit conversions, data interpretation, statistics, probability',
      complexity: level >= 600 ? 'Complex multi-step problem solving, advanced data analysis' : 'Multi-step problem solving',
      calculator: 'allowed'
    },
    'Algebra': {
      topics: 'linear equations, systems, inequalities, quadratics, polynomials, rational expressions, exponentials',
      complexity: level >= 640 ? 'Advanced algebraic manipulation, complex systems and equations' : 'Solid algebraic reasoning',
      calculator: 'allowed'
    }
  };

  const spec = domainSpecs[domain];
  const timing = 80 + (level - 500) * 0.85;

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
- Clear problem statements with real-world context where appropriate
- Four distinct numerical answer choices
- Step-by-step logical reasoning in explanations
- Focus on advanced problem-solving strategies and mathematical reasoning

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
- Level: ${level} (advanced grammar, usage, punctuation)
- Answer sequence: ${batchAnswers.join(', ')}
- Context: Standalone grammar questions with sentence contexts

STANDARD ENGLISH CONVENTIONS FOCUS:
- Advanced grammar rules and complex sentence structures
- Sophisticated usage, punctuation, and syntax
- Error identification and correction
- Complex grammatical constructions and agreement
- Advanced punctuation usage and style

LEVEL 640 COMPLEXITY:
Complex grammatical analysis requiring sophisticated understanding of advanced grammar rules, intricate sentence structures, and expert-level usage conventions.

QUESTION TYPES:
- "Which choice corrects the error in the underlined portion?"
- "Which choice is grammatically correct?"
- "Which choice maintains proper parallel structure?"
- "Which choice uses punctuation correctly?"

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Grammar question with sentence context for analysis...",
      "choices": {
        "A": "Grammar option A", "B": "Grammar option B", "C": "Grammar option C", "D": "Grammar option D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice follows advanced grammatical conventions..."
    }
  ]
}`;
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 23}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Batch 8: Targets 23-25');
  console.log('- Math Problem Solving 620 (39 questions)');
  console.log('- English Standard English Conventions 640 (39 questions)');
  console.log('- Math Algebra 640 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 8 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 23}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${852 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);