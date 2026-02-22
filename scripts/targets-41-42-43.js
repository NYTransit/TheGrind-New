import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 14: Math Problem Solving 580 + English Words in Context 520 + English Organization 580
const TARGETS = [
  { section: 'math', domain: 'Problem Solving', level: 580, needed: 39 },
  { section: 'english', domain: 'Words in Context', level: 520, needed: 39 },
  { section: 'english', domain: 'Organization', level: 580, needed: 39 }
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
  const timing = 85 + (level - 500) * 0.8;

  return `Generate exactly ${batchAnswers.length} SAT Math Problem Solving questions at Level ${level}.

SPECIFICATIONS:
- Domain: Problem Solving (multi-step problem solving, data analysis, statistics, probability, modeling)
- Level: ${level}
- Answer sequence: ${batchAnswers.join(', ')}
- Expected time: ${Math.round(timing)} seconds per question
- Calculator: allowed

COMPLEXITY: Advanced problem-solving strategies requiring sophisticated multi-step reasoning and higher-level analytical skills.

PROBLEM SOLVING TOPICS:
- Complex multi-step word problems
- Advanced data analysis and interpretation
- Sophisticated statistical reasoning
- Advanced probability calculations
- Mathematical modeling applications
- Complex real-world scenario analysis

QUESTION FORMAT:
- Present sophisticated problem-solving scenarios
- Require advanced analytical thinking
- Four distinct answer choices with complex reasoning
- Focus on higher-level problem-solving strategies

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Advanced problem-solving scenario requiring sophisticated analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Advanced problem-solving solution demonstrating sophisticated reasoning..."
    }
  ]
}`;
}

function generateEnglishPrompt(domain, level, batchAnswers) {
  if (domain === 'Words in Context') {
    return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (vocabulary in context, word choice analysis, precise meaning)
- Level: ${level} (solid analytical complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (160-200 words) requiring solid vocabulary analysis

WORDS IN CONTEXT FOCUS:
- Solid vocabulary understanding in context
- Word choice analysis and precision
- Contextual meaning determination
- Appropriate word selection for tone and style
- Competent semantic analysis

LEVEL 520 COMPLEXITY:
Solid vocabulary analysis requiring competent understanding of word meanings in context, appropriate word choice evaluation, and foundational semantic reasoning skills.

QUESTION TYPES:
- "As used in line X, '[word]' most nearly means..."
- "Which choice provides the most appropriate word for the context?"
- "The author's use of '[word]' serves to..."
- "In context, '[phrase]' suggests..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Solid vocabulary analysis question requiring competent understanding...",
      "passage": "Passage requiring solid vocabulary analysis...",
      "choices": {
        "A": "Word A", "B": "Word B", "C": "Word C", "D": "Word D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice demonstrates solid vocabulary understanding..."
    }
  ]
}`;
  } else { // Organization
    return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (advanced sentence placement, complex transitions, sophisticated flow)
- Level: ${level} (advanced organizational complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (180-220 words) requiring advanced organizational analysis

ORGANIZATION FOCUS:
- Advanced sentence placement and sequencing
- Complex transitional relationships
- Sophisticated logical flow and coherence
- Advanced paragraph structure and development
- Complex organizational patterns

LEVEL 580 COMPLEXITY:
Advanced organizational analysis requiring sophisticated understanding of sentence placement, complex transitional relationships, advanced logical flow, and high-level structural coherence.

QUESTION TYPES:
- "To make this paragraph most logical, sentence X should be placed..."
- "Which choice provides the most effective transition?"
- "The writer wants to add a sentence that... Where should this sentence be placed?"
- "Which choice best maintains the paragraph's focus?"

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Advanced organizational question requiring sophisticated understanding...",
      "passage": "Passage requiring advanced organizational analysis...",
      "choices": {
        "A": "Organization A", "B": "Organization B", "C": "Organization C", "D": "Organization D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice demonstrates advanced organizational understanding..."
    }
  ]
}`;
  }
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 41}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Batch 14: Targets 41-43');
  console.log('- Math Problem Solving 580 (39 questions)');
  console.log('- English Words in Context 520 (39 questions)');
  console.log('- English Organization 580 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 14 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 41}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${1536 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);