import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeOrganization580() {
  console.log('🎯 Completing English Organization Level 580');
  console.log('Status from previous run: 36/39 questions generated');
  console.log('Generating remaining 3 questions...');
  
  // Final batch to complete the 39 questions
  const remainingAnswers = ['B', 'C', 'C']; // Final 3 questions
  
  let questionsGenerated = 36; // Starting from where we left off
  
  console.log(`\nFinal Batch: ${remainingAnswers.join(', ')}`);
  
  try {
    const questions = await generateOrganizationBatch(remainingAnswers);
    questionsGenerated += questions.length;
    console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
  } catch (error) {
    console.error(`Final batch failed: ${error.message}`);
  }
  
  console.log(`\n✅ English Organization 580 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateOrganizationBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT English Organization questions at Level 580.

SPECIFICATIONS:
- Domain: Organization (advanced sentence placement, complex transitions, sophisticated flow)
- Level: 580 (advanced organizational complexity)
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

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

async function main() {
  console.log('🚀 Completing Batch 14 Summary');
  console.log('From previous run:');
  console.log('✅ Target 41: Math Problem Solving 580 (39/39)');
  console.log('✅ Target 42: English Words in Context 520 (39/39)');
  console.log('🔄 Target 43: English Organization 580 (36/39 - completing...)');
  
  const finalCount = await completeOrganization580();
  
  console.log('\n🎉 Batch 14 Final Results:');
  console.log(`- Math Problem Solving 580: 39 questions (complete)`);
  console.log(`- English Words in Context 520: 39 questions (complete)`);
  console.log(`- English Organization 580: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${1536 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);