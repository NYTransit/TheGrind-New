import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Next 3 targets: 1 English + 2 Math domains
const TARGETS = [
  { section: 'english', domain: 'Words in Context', level: 680, needed: 39 },
  { section: 'math', domain: 'Advanced Math', level: 660, needed: 39 },
  { section: 'math', domain: 'Functions', level: 620, needed: 39 }
];

async function generateBatch(target, batchAnswers) {
  const { section, domain, level } = target;
  
  console.log(`Generating ${batchAnswers.length}: ${batchAnswers.join(', ')}`);
  
  const prompt = section === 'english' ? 
    generateEnglishPrompt(domain, level, batchAnswers) :
    generateMathPrompt(domain, level, batchAnswers);

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.7
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

function generateEnglishPrompt(domain, level, batchAnswers) {
  return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain}
- Level: ${level} (sophisticated vocabulary, complex context)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (120-180 words) with challenging vocabulary

VOCABULARY FOCUS:
- Advanced academic vocabulary requiring sophisticated analysis
- Multiple plausible definitions that test nuanced understanding
- Question format: "As used in the passage, [word] most nearly means..."
- Context should require deep comprehension to distinguish correct meaning

LEVEL 680 COMPLEXITY:
Highly sophisticated vocabulary requiring expert-level context analysis and nuanced understanding of word meanings in complex passages.

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "As used in the passage, [target word] most nearly means",
      "passage": "Complex passage with sophisticated vocabulary...",
      "choices": {
        "A": "Definition A", "B": "Definition B", "C": "Definition C", "D": "Definition D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this definition best fits the sophisticated context..."
    }
  ]
}`;
}

function generateMathPrompt(domain, level, batchAnswers) {
  const domainSpecs = {
    'Advanced Math': {
      topics: 'polynomials, rational functions, exponential/logarithmic functions, trigonometry, complex numbers',
      complexity: level >= 650 ? 'Multi-step algebraic manipulation, advanced function analysis' : 'Moderate algebraic complexity'
    },
    'Functions': {
      topics: 'function notation, domain/range, composition, transformations, modeling',
      complexity: level >= 600 ? 'Complex function relationships and transformations' : 'Function analysis and interpretation'
    }
  };

  const spec = domainSpecs[domain];
  const timing = 90 + (level - 500) * 0.8;

  return `Generate exactly ${batchAnswers.length} SAT Math ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (${spec.topics})
- Level: ${level}
- Answer sequence: ${batchAnswers.join(', ')}
- Expected time: ${Math.round(timing)} seconds per question
- Calculator: allowed for Advanced Math, not allowed for Functions

COMPLEXITY: ${spec.complexity}

MATH FORMAT:
- Use clean, simple numbers when possible
- Show work steps clearly in explanations
- Multiple-choice format with 4 distinct options
- Level-appropriate difficulty requiring ${level >= 650 ? 'advanced' : 'solid'} mathematical reasoning

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Math question text with clear problem statement...",
      "choices": {
        "A": "Option A", "B": "Option B", "C": "Option C", "D": "Option D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Step-by-step solution showing mathematical reasoning..."
    }
  ]
}`;
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 11}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  
  console.log(`✅ ${section.toUpperCase()} ${domain} ${level}: ${allQuestions.length}/${needed} questions`);
  return allQuestions;
}

async function main() {
  console.log('🎯 Processing Targets 11-13');
  console.log('- English Words in Context 680 (39 questions)');
  console.log('- Math Advanced Math 660 (39 questions)');
  console.log('- Math Functions 620 (39 questions)');
  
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
  
  console.log('\n🎉 Targets 11-13 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 11}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${385 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);