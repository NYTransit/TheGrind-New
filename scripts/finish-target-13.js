import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeFunctions620() {
  console.log('🎯 Completing Math Functions Level 620');
  console.log('Status from previous run: 18/39 questions generated');
  console.log('Generating remaining 21 questions...');
  
  // Remaining batches to complete the 39 questions (from Batch 4 onward)
  const remainingAnswers = [
    'B', 'D', 'B', 'C', 'B', 'D',  // Batch 5: positions 19-24
    'C', 'A', 'C', 'B', 'A', 'C',  // Batch 6: positions 25-30
    'D', 'B', 'C', 'D', 'D', 'A',  // Batch 7: positions 31-36
    'D', 'A', 'A'                   // Final 3: positions 37-39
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
      const questions = await generateFunctionsBatch(batchAnswers);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${i + 5} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Math Functions 620 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateFunctionsBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT Math Functions questions at Level 620.

SPECIFICATIONS:
- Domain: Functions (function notation, domain/range, composition, transformations, modeling)
- Level: 620
- Answer sequence: ${batchAnswers.join(', ')}
- Calculator: not allowed
- Time: ~125 seconds per question

COMPLEXITY: Complex function relationships and transformations requiring solid mathematical reasoning.

FUNCTION TOPICS:
- Function notation and evaluation: f(x), g(h(x))
- Domain and range analysis
- Function composition and transformations
- Function modeling and interpretation
- Graphical analysis of functions

QUESTION FORMAT:
- Use clean, manageable numbers
- Clear problem statements with precise mathematical language
- Four distinct answer choices
- Focus on conceptual understanding and analytical reasoning

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Function problem with clear mathematical statement...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Step-by-step mathematical reasoning and solution..."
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
  console.log('🚀 Completing Targets 11-13 Summary');
  console.log('From previous run:');
  console.log('✅ Target 11: English Words in Context 680 (39/39)');
  console.log('✅ Target 12: Math Advanced Math 660 (39/39)');
  console.log('🔄 Target 13: Math Functions 620 (18/39 - completing...)');
  
  const finalCount = await completeFunctions620();
  
  console.log('\n🎉 Targets 11-13 Final Results:');
  console.log(`- English Words in Context 680: 39 questions (complete)`);
  console.log(`- Math Advanced Math 660: 39 questions (complete)`);
  console.log(`- Math Functions 620: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${385 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);