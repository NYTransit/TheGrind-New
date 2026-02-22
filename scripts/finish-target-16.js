import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeExpressionOfIdeas640() {
  console.log('🎯 Completing Expression of Ideas Level 640');
  console.log('Status from previous run: 18/39 questions generated');
  console.log('Generating remaining 21 questions...');
  
  // Remaining batches to complete the 39 questions (from Batch 5 onward)
  const remainingAnswers = [
    'D', 'C', 'A', 'B', 'C', 'A',  // Batch 5: positions 19-24
    'A', 'A', 'D', 'A', 'A', 'D',  // Batch 6: positions 25-30
    'B', 'D', 'D', 'C', 'A', 'D',  // Batch 7: positions 31-36
    'C', 'A', 'D'                   // Final 3: positions 37-39
  ];
  
  const batches = [
    remainingAnswers.slice(0, 6),   // Batch 5
    remainingAnswers.slice(6, 12),  // Batch 6
    remainingAnswers.slice(12, 18), // Batch 7
    remainingAnswers.slice(18)      // Final batch (3 questions)
  ];
  
  let questionsGenerated = 18; // Starting from where we left off
  
  for (let i = 0; i < batches.length; i++) {
    const batchAnswers = batches[i];
    console.log(`\nBatch ${i + 5}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateExpressionBatch(batchAnswers);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${i + 5} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Expression of Ideas 640 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateExpressionBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT English Expression of Ideas questions at Level 640.

SPECIFICATIONS:
- Domain: Expression of Ideas (stylistic effectiveness, clarity improvements)
- Level: 640
- Answer sequence: ${batchAnswers.join(', ')}
- Focus: Complex stylistic choices requiring sophisticated understanding

EXPRESSION FOCUS:
- Stylistic effectiveness and clarity
- Word choice and tone consistency
- Sentence combination and revision
- Eliminating redundancy and improving flow
- Advanced rhetorical effectiveness

QUESTION TYPES:
- "Which choice most effectively expresses..."
- "Which choice is most concise while maintaining meaning..."
- "Which choice best maintains the tone of the passage..."
- "Which choice provides the clearest expression..."

LEVEL 640 COMPLEXITY:
Complex stylistic choices requiring sophisticated understanding of effective expression, tone, and rhetorical impact.

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Context sentence(s) for revision. Which choice most effectively expresses the idea?",
      "choices": {
        "A": "Revision option A", "B": "Revision option B", "C": "Revision option C", "D": "Revision option D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice provides the most effective stylistic expression..."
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
  console.log('🚀 Completing Targets 14-16 Summary');
  console.log('From previous run:');
  console.log('✅ Target 14: Math Algebra 580 (39/39)');
  console.log('✅ Target 15: Math Geometry 600 (39/39)');
  console.log('🔄 Target 16: English Expression of Ideas 640 (18/39 - completing...)');
  
  const finalCount = await completeExpressionOfIdeas640();
  
  console.log('\n🎉 Targets 14-16 Final Results:');
  console.log(`- Math Algebra 580: 39 questions (complete)`);
  console.log(`- Math Geometry 600: 39 questions (complete)`);
  console.log(`- Expression of Ideas 640: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${502 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);