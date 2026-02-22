import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Batch 13: English Information/Ideas 580 + Math Advanced Math 580 + English Craft/Structure 580
const TARGETS = [
  { section: 'english', domain: 'Information and Ideas', level: 580, needed: 39 },
  { section: 'math', domain: 'Advanced Math', level: 580, needed: 39 },
  { section: 'english', domain: 'Craft and Structure', level: 580, needed: 39 }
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
  const timing = 80 + (level - 500) * 0.8;

  return `Generate exactly ${batchAnswers.length} SAT Math Advanced Math questions at Level ${level}.

SPECIFICATIONS:
- Domain: Advanced Math (trigonometry, complex numbers, polynomials, logarithms, exponentials, sequences, series)
- Level: ${level}
- Answer sequence: ${batchAnswers.join(', ')}
- Expected time: ${Math.round(timing)} seconds per question
- Calculator: not allowed

COMPLEXITY: Advanced mathematical concepts requiring sophisticated reasoning and higher-level analytical skills.

ADVANCED MATH TOPICS:
- Advanced trigonometric identities and equations
- Polynomial operations and complex factoring
- Logarithmic and exponential relationships
- Sequence and series analysis
- Advanced algebraic manipulations
- Complex number operations

QUESTION FORMAT:
- Use sophisticated mathematical language and notation
- Present multi-step analytical problems
- Four distinct answer choices requiring advanced reasoning
- Focus on higher-level mathematical concepts

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Advanced math problem requiring sophisticated analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Advanced mathematical solution demonstrating sophisticated reasoning..."
    }
  ]
}`;
}

function generateEnglishPrompt(domain, level, batchAnswers) {
  if (domain === 'Information and Ideas') {
    return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (advanced main ideas, complex inferences, sophisticated analysis)
- Level: ${level} (advanced analytical complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (180-220 words) requiring advanced analytical skills

INFORMATION AND IDEAS FOCUS:
- Advanced main ideas and central themes
- Complex supporting details and evidence relationships
- Sophisticated inferences and implications
- Advanced author's purpose and perspective analysis
- Nuanced passage interpretation

LEVEL 580 COMPLEXITY:
Advanced reading comprehension requiring sophisticated analytical skills, complex inference capabilities, advanced textual relationships, and high-level interpretive precision.

QUESTION TYPES:
- "The passage's central argument implies..."
- "The author's perspective on [topic] can best be characterized as..."
- "Which choice provides the strongest evidence for..."
- "The relationship between [concepts] suggests..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Advanced comprehension question requiring sophisticated analysis...",
      "passage": "Complex passage requiring advanced analytical skills...",
      "choices": {
        "A": "Analysis A", "B": "Analysis B", "C": "Analysis C", "D": "Analysis D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice demonstrates advanced understanding..."
    }
  ]
}`;
  } else { // Craft and Structure
    return `Generate exactly ${batchAnswers.length} SAT English ${domain} questions at Level ${level}.

SPECIFICATIONS:
- Domain: ${domain} (advanced text structure, complex purpose, sophisticated arguments)
- Level: ${level} (advanced structural complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Include passages (180-220 words) requiring advanced structural analysis

CRAFT AND STRUCTURE FOCUS:
- Advanced text architecture and organizational patterns
- Complex rhetorical strategies and purpose analysis
- Sophisticated point of view and perspective evaluation
- Advanced argument structures and logical frameworks
- Complex transitional relationships

LEVEL 580 COMPLEXITY:
Advanced structural analysis requiring sophisticated understanding of organizational patterns, complex rhetorical strategies, advanced argument evaluation, and high-level analytical precision.

QUESTION TYPES:
- "The passage's structural strategy serves to..."
- "The author's rhetorical approach is designed to..."
- "Which choice best describes the relationship between..."
- "The organizational pattern employed here functions to..."

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Advanced structural analysis question requiring sophisticated understanding...",
      "passage": "Complex passage requiring advanced analytical expertise...",
      "choices": {
        "A": "Analysis A", "B": "Analysis B", "C": "Analysis C", "D": "Analysis D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice demonstrates advanced structural understanding..."
    }
  ]
}`;
  }
}

async function processTarget(target, targetIndex) {
  const { section, domain, level, needed } = target;
  
  console.log(`\n🚀 TARGET ${targetIndex + 38}: ${section.toUpperCase()} - ${domain} - Level ${level}`);
  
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
  console.log('🎯 Processing Batch 13: Targets 38-40');
  console.log('- English Information and Ideas 580 (39 questions)');
  console.log('- Math Advanced Math 580 (39 questions)');
  console.log('- English Craft and Structure 580 (39 questions)');
  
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
  
  console.log('\n🎉 Batch 13 Summary:');
  results.forEach((r, i) => {
    const status = r.success ? '✅' : '⚠️';
    const section = r.target.section.toUpperCase();
    console.log(`Target ${i + 38}: ${section} ${r.target.domain} ${r.target.level} - ${r.generated}/${r.target.needed} ${status}`);
  });
  
  console.log(`\nBatch Total: ${totalGenerated}/117 questions`);
  console.log(`Overall Progress: ${1425 + totalGenerated}/3,882 questions`);
}

main().catch(console.error);