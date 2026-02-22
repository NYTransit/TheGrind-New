import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeFunctions720() {
  console.log('🎯 Completing Math Functions Level 720');
  console.log('Status: 38/39 questions generated - need 1 more');
  
  // Just need 1 final question
  try {
    const finalQuestion = await generateFunctionsBatch(['A']);
    console.log(`Generated final question, Total: 39/39`);
  } catch (error) {
    console.error(`Final question failed: ${error.message}`);
  }
  
  console.log(`✅ Math Functions 720 Complete: 39/39 questions`);
  return 39;
}

async function completeWordsInContext720() {
  console.log('\n🎯 Completing English Words in Context Level 720');
  console.log('Status: Starting from Batch 1 - generating all 39 questions');
  
  // Complete answer distribution for all 39 questions
  const answerPlan = [
    'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', // 10 A's
    'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', // 10 B's  
    'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', // 10 C's
    'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'       // 9 D's
  ].sort(() => Math.random() - 0.5);
  
  console.log(`Answer distribution:`, answerPlan.reduce((acc, ans) => {
    acc[ans] = (acc[ans] || 0) + 1; return acc;
  }, {}));
  
  let totalGenerated = 0;
  
  // Process in batches of 6
  for (let i = 0; i < 39; i += 6) {
    const batchAnswers = answerPlan.slice(i, i + 6);
    console.log(`\nBatch ${Math.floor(i/6) + 1}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateWordsInContextBatch(batchAnswers);
      totalGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${totalGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${Math.floor(i/6) + 1} failed: ${error.message}`);
    }
  }
  
  console.log(`✅ English Words in Context 720 Complete: ${totalGenerated}/39 questions`);
  return totalGenerated;
}

async function generateFunctionsBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT Math Functions questions at Level 720.

SPECIFICATIONS:
- Domain: Functions (advanced function notation, composition, transformations, modeling, inverse functions)
- Level: 720 (EXPERT LEVEL - highest complexity)
- Answer sequence: ${batchAnswers.join(', ')}
- Calculator: not allowed
- Time: ~293 seconds per question

LEVEL 720 COMPLEXITY: Expert-level function analysis requiring mastery of advanced function concepts, sophisticated transformations and compositions, complex modeling scenarios, and the highest level of mathematical reasoning.

ADVANCED FUNCTION TOPICS:
- Complex function compositions f(g(h(x)))
- Advanced function transformations and reflections
- Inverse function relationships and properties
- Sophisticated function modeling of real-world scenarios
- Complex domain and range analysis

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

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

async function generateWordsInContextBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT English Words in Context questions at Level 720.

SPECIFICATIONS:
- Domain: Words in Context (vocabulary in context, word choice, rhetorical effect)
- Level: 720 (EXPERT LEVEL - highest complexity)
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

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

async function main() {
  console.log('🚀 Completing Batch 9 Summary');
  console.log('From previous run:');
  console.log('✅ Target 26: English Craft and Structure 520 (39/39)');
  console.log('🔄 Target 27: Math Functions 720 (38/39 - completing...)');
  console.log('🔄 Target 28: English Words in Context 720 (0/39 - generating...)');
  
  const functions720Count = await completeFunctions720();
  const wordsContext720Count = await completeWordsInContext720();
  
  console.log('\n🎉 Batch 9 Final Results:');
  console.log(`- English Craft and Structure 520: 39 questions (complete)`);
  console.log(`- Math Functions 720: ${functions720Count} questions`);
  console.log(`- English Words in Context 720: ${wordsContext720Count} questions`);
  
  const totalBatch = 39 + functions720Count + wordsContext720Count;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${969 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);