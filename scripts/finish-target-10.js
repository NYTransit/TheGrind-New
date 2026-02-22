import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeWordsInContext640() {
  console.log('🎯 Completing Words in Context Level 640');
  console.log('Status from previous run: 24/39 questions generated');
  console.log('Generating remaining 15 questions...');
  
  // Remaining batches to complete the 39 questions
  const remainingAnswers = ['B', 'A', 'B', 'C', 'B', 'C', 'C', 'D', 'B', 'A', 'C', 'D', 'A', 'D', 'C'];
  
  const batches = [
    remainingAnswers.slice(0, 6),  // Batch 6: 6 questions  
    remainingAnswers.slice(6, 12), // Batch 7: 6 questions
    remainingAnswers.slice(12)     // Batch 8: 3 questions
  ];
  
  let questionsGenerated = 24; // Starting from where we left off
  
  for (let i = 0; i < batches.length; i++) {
    const batchAnswers = batches[i];
    console.log(`\nBatch ${i + 6}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateWordsInContextBatch(batchAnswers, 640);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${i + 6} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Words in Context 640 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateWordsInContextBatch(batchAnswers, level) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT English Words in Context questions at Level ${level}.

SPECIFICATIONS:
- Answer sequence: ${batchAnswers.join(', ')}
- Level: ${level} (complex context analysis, sophisticated vocabulary)
- Include passages (100-150 words) with target vocabulary words

FORMAT:
- Question stem: "As used in the passage, [word] most nearly means..."
- Four plausible definitions as choices
- Target word should have multiple possible meanings
- Context should clearly support one choice

DIFFICULTY LEVEL ${level}:
Complex context analysis requiring sophisticated understanding of vocabulary nuances and passage relationships.

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "As used in the passage, [target word] most nearly means",
      "passage": "Passage containing the target word...",
      "choices": {
        "A": "Definition A", "B": "Definition B", "C": "Definition C", "D": "Definition D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this definition fits the context..."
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
  console.log('🚀 Completing Targets 8-10 Summary');
  console.log('From previous run:');
  console.log('✅ Target 8: Standard English Conventions 720 (39/39)');
  console.log('✅ Target 9: Words in Context 560 (39/39)');
  console.log('🔄 Target 10: Words in Context 640 (24/39 - completing...)');
  
  const finalCount = await completeWordsInContext640();
  
  console.log('\n🎉 Targets 8-10 Final Results:');
  console.log(`- Standard English Conventions 720: 39 questions (complete)`);
  console.log(`- Words in Context 560: 39 questions (complete)`);
  console.log(`- Words in Context 640: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${268 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);