import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Next 3 targets: Math Algebra + Math Geometry + English Expression
const TARGETS = [
  { section: 'math', domain: 'Algebra', level: 580, needed: 39 },
  { section: 'math', domain: 'Geometry', level: 600, needed: 39 },
  { section: 'english', domain: 'Expression of Ideas', level: 640, needed: 39 }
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
    'Algebra': {
      topics: 'linear equations, systems, inequalities, quadratics, polynomials, rational expressions',
      complexity: level >= 600 ? 'Multi-step algebraic solutions, complex systems' : 'Solid algebraic reasoning with moderate complexity',
      calculator: 'allowed'
    },
    'Geometry': {
      topics: 'area, volume, coordinate geometry, triangles, circles, angles, similarity',
      complexity: level >= 600 ? 'Complex geometric relationships, advanced coordinate geometry' : 'Solid geometric reasoning and calculations',
      calculator: 'allowed'
    }
  };

  const spec = domainSpecs[domain];
  const timing = 85 + (level - 500) * 0.7;

  return `Generate exactly ${batchAnswers.length} SAT Math ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (${spec.topics})
- Level: ${level}
- Answer sequence: ${batchAnswers.join(', ')}
- Expected time: ${Math.round(timing)} seconds per question
- Calculator: ${spec.calculator}

COMPLEXITY: ${spec.complexity}

MATH FORMAT:
- Use clean, manageable numbers
- Clear problem statements with precise mathematical language
- Four distinct numerical or algebraic answer choices
- Show logical reasoning path in explanations
- Focus on conceptual understanding and problem-solving skills

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "${domain} problem with clear mathematical statement...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Step-by-step mathematical solution and reasoning..."
    }
  ]
}`;
}

function generateEnglishPrompt(domain, level, batchAnswers) {
  return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain}
- Level: ${level} (stylistic effectiveness, clarity improvements)
- Answer sequence: ${batchAnswers.join(', ')}
- Context: Sentence or paragraph revision for better expression

EXPRESSION OF IDEAS FOCUS:
- Stylistic effectiveness and clarity
- Word choice and tone consistency
- Sentence combination and revision
- Eliminating redundancy and improving flow
- Question types: "Which choice best expresses...", "Which choice is most concise..."

LEVEL 640 COMPLEXITY:
Complex stylistic choices requiring sophisticated understanding of effective expression, tone, and rhetorical impact.

QUESTION FORMAT:
- Provide context sentences or paragraphs
- Focus on improving clarity, style, and effectiveness
- Four distinct revision choices
- Test understanding of conciseness, tone, and stylistic appropriateness

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Expression question with context for revision...",
      "choices": {
        "A": "Revision A", "B": "Revision B", "C": "Revision C", "D": "Revision D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice provides the most effective expression..."
    }
  ]
}`;
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 14}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Targets 14-16');
  console.log('- Math Algebra 580 (39 questions)');
  console.log('- Math Geometry 600 (39 questions)');
  console.log('- English Expression of Ideas 640 (39 questions)');
  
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
  
  console.log('\n🎉 Targets 14-16 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 14}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${502 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);