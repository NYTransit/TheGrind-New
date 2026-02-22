import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 9: English Craft and Structure + Math Advanced Functions + English Advanced Words in Context
const TARGETS = [
  { section: 'english', domain: 'Craft and Structure', level: 520, needed: 39 },
  { section: 'math', domain: 'Functions', level: 720, needed: 39 },
  { section: 'english', domain: 'Words in Context', level: 720, needed: 39 }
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
  const timing = 95 + (level - 500) * 0.9;

  return `Generate exactly ${batchAnswers.length} SAT Math Functions questions at Level ${level}.

SPECIFICATIONS:
- Domain: Functions (advanced function notation, composition, transformations, modeling, inverse functions)
- Level: ${level} (EXPERT LEVEL - highest complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Expected time: ${Math.round(timing)} seconds per question
- Calculator: not allowed

LEVEL 720 COMPLEXITY: Expert-level function analysis requiring mastery of advanced function concepts, sophisticated transformations and compositions, complex modeling scenarios, and the highest level of mathematical reasoning.

ADVANCED FUNCTION TOPICS:
- Complex function compositions f(g(h(x)))
- Advanced function transformations and reflections
- Inverse function relationships and properties
- Sophisticated function modeling of real-world scenarios
- Complex domain and range analysis
- Advanced parametric and piecewise functions

QUESTION FORMAT:
- Use sophisticated mathematical language and notation
- Present complex multi-step analytical problems
- Four distinct answer choices requiring expert reasoning
- Focus on the most advanced function concepts

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Expert-level functions problem requiring mastery of advanced concepts...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Sophisticated mathematical analysis demonstrating expert-level reasoning..."
    }
  ]
}`;
}

function generateEnglishPrompt(domain, level, batchAnswers) {
  if (domain === 'Craft and Structure') {
    return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (text structure, purpose, point of view, arguments)
- Level: ${level} (moderate complexity analysis)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (160-200 words) for structural analysis

CRAFT AND STRUCTURE FOCUS:
- Text structure and organizational patterns
- Author's purpose and rhetorical strategies
- Point of view and perspective analysis
- Argument structure and logical reasoning
- Transitions and paragraph relationships

LEVEL 520 COMPLEXITY:
Moderate analytical complexity requiring solid understanding of text structure, clear recognition of rhetorical strategies, and competent analysis of organizational patterns.

QUESTION TYPES:
- "The structure of the passage is best described as..."
- "The author's primary purpose is to..."
- "Which choice best describes the function of the second paragraph?"
- "The author uses [technique] in order to..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Structural analysis question about the passage organization...",
      "passage": "Well-structured passage requiring solid analytical skills...",
      "choices": {
        "A": "Structure A", "B": "Structure B", "C": "Structure C", "D": "Structure D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice best captures the passage's structural elements..."
    }
  ]
}`;
  } else { // Words in Context
    return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (vocabulary in context, word choice, rhetorical effect)
- Level: ${level} (EXPERT LEVEL - highest complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (180-220 words) with sophisticated vocabulary

WORDS IN CONTEXT FOCUS:
- Advanced vocabulary analysis and contextual meaning
- Sophisticated word choice and rhetorical effect
- Complex connotation and tone analysis
- Expert-level semantic relationships
- Advanced figurative language and literary devices

LEVEL 720 COMPLEXITY:
Expert-level vocabulary analysis requiring mastery of sophisticated word meanings, nuanced contextual understanding, advanced rhetorical awareness, and the highest level of linguistic precision.

QUESTION TYPES:
- "As used in line X, '[sophisticated word]' most nearly means..."
- "The author's choice of '[advanced word]' serves to..."
- "Which choice provides the best evidence for the rhetorical effect of..."
- "The word '[complex term]' in context suggests..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Expert vocabulary question requiring sophisticated analysis...",
      "passage": "Linguistically complex passage with advanced vocabulary...",
      "choices": {
        "A": "Meaning A", "B": "Meaning B", "C": "Meaning C", "D": "Meaning D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice captures the sophisticated contextual meaning..."
    }
  ]
}`;
  }
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 26}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Batch 9: Targets 26-28');
  console.log('- English Craft and Structure 520 (39 questions)');
  console.log('- Math Functions 720 (39 questions)');
  console.log('- English Words in Context 720 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 9 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 26}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${969 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);