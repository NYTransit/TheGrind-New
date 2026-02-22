import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 10: English Organization + English Advanced Organization + English Advanced Grammar
const TARGETS = [
  { section: 'english', domain: 'Organization', level: 520, needed: 39 },
  { section: 'english', domain: 'Organization', level: 720, needed: 39 },
  { section: 'english', domain: 'Standard English Conventions', level: 720, needed: 39 }
];

async function generateBatch(target, batchAnswers) {
  const { section, domain, level } = target;
  
  console.log(`Generating ${batchAnswers.length}: ${batchAnswers.join(', ')}`);
  
  const prompt = generateEnglishPrompt(domain, level, batchAnswers);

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
  if (domain === 'Organization') {
    if (level === 520) {
      return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (logical flow, transitions, paragraph structure, sequence)
- Level: ${level} (moderate organizational analysis)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (150-180 words) requiring organizational improvements

ORGANIZATION FOCUS:
- Logical paragraph sequencing and flow
- Effective transitions and connections
- Coherent argument structure
- Clear introduction, body, and conclusion organization
- Sentence placement and ordering

LEVEL 520 COMPLEXITY:
Moderate organizational complexity requiring solid understanding of logical flow, clear recognition of structural relationships, and competent analysis of paragraph organization.

QUESTION TYPES:
- "To improve the flow of the passage, sentence X should be placed..."
- "Which transition would best connect these two paragraphs?"
- "The most logical sequence for these sentences would be..."
- "Where would this sentence be most effectively placed?"

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Organizational question about paragraph structure and flow...",
      "passage": "Passage requiring moderate organizational analysis...",
      "choices": {
        "A": "Organization A", "B": "Organization B", "C": "Organization C", "D": "Organization D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice creates the most logical organizational flow..."
    }
  ]
}`;
    } else { // Level 720
      return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (advanced logical flow, complex transitions, sophisticated structure)
- Level: ${level} (EXPERT LEVEL - highest organizational complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (200-240 words) with complex organizational challenges

ORGANIZATION FOCUS:
- Sophisticated argument architecture and logical progression
- Complex transitional relationships and rhetorical flow
- Advanced paragraph organization and structural cohesion
- Expert-level sequence analysis and structural optimization
- Intricate connections between ideas and sections

LEVEL 720 COMPLEXITY:
Expert-level organizational analysis requiring mastery of sophisticated structural relationships, advanced understanding of rhetorical flow, complex transitional logic, and the highest level of organizational precision.

QUESTION TYPES:
- "The most sophisticated organizational strategy would be to..."
- "Which complex transition best maintains the argument's logical architecture?"
- "The optimal structural reorganization would involve..."
- "To achieve maximum rhetorical effectiveness, this section should..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Expert organizational question requiring sophisticated structural analysis...",
      "passage": "Complex passage requiring advanced organizational expertise...",
      "choices": {
        "A": "Strategy A", "B": "Strategy B", "C": "Strategy C", "D": "Strategy D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice creates the most sophisticated organizational structure..."
    }
  ]
}`;
    }
  } else { // Standard English Conventions Level 720
    return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (expert grammar, advanced usage, sophisticated conventions)
- Level: ${level} (EXPERT LEVEL - highest grammatical complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Context: Complex grammatical constructions requiring expert analysis

STANDARD ENGLISH CONVENTIONS FOCUS:
- Mastery-level grammar rules and exceptions
- Sophisticated usage conventions and style
- Complex punctuation in intricate sentence structures
- Advanced syntactic relationships and agreement
- Expert-level error identification and correction

LEVEL 720 COMPLEXITY:
Expert-level grammatical analysis requiring mastery of the most sophisticated grammar rules, complex syntactic structures, advanced usage conventions, and the highest level of linguistic precision.

QUESTION TYPES:
- "Which choice demonstrates mastery of advanced grammatical conventions?"
- "The most sophisticated correction for this complex construction is..."
- "Which choice maintains proper syntax in this intricate sentence?"
- "The expert-level punctuation for this structure requires..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Expert grammar question requiring mastery of sophisticated conventions...",
      "choices": {
        "A": "Grammar A", "B": "Grammar B", "C": "Grammar C", "D": "Grammar D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice demonstrates mastery of advanced grammatical conventions..."
    }
  ]
}`;
  }
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 29}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Batch 10: Targets 29-31');
  console.log('- English Organization 520 (39 questions)');
  console.log('- English Organization 720 (39 questions)');
  console.log('- English Standard English Conventions 720 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 10 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 29}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${1086 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);