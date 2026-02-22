import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeAdvancedMath700() {
  console.log('🎯 Completing Math Advanced Math Level 700');
  console.log('Status from previous run: 24/39 questions generated');
  console.log('Generating remaining 15 questions...');
  
  // Remaining batches to complete the 39 questions (from Batch 5 onward)
  const remainingAnswers = [
    'A', 'A', 'C', 'B', 'D', 'C',  // Batch 5: positions 25-30
    'A', 'C', 'B', 'A', 'D', 'A',  // Batch 6: positions 31-36
    'C', 'D', 'D'                   // Final 3: positions 37-39
  ];
  
  const batches = [
    remainingAnswers.slice(0, 6),   // Batch 5
    remainingAnswers.slice(6, 12),  // Batch 6
    remainingAnswers.slice(12)      // Final batch (3 questions)
  ];
  
  let questionsGenerated = 24; // Starting from where we left off
  
  for (let i = 0; i < batches.length; i++) {
    const batchAnswers = batches[i];
    console.log(`\nBatch ${i + 5}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateAdvancedMathBatch(batchAnswers);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${i + 5} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Math Advanced Math 700 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateAdvancedMathBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT Math Advanced Math questions at Level 700.

SPECIFICATIONS:
- Domain: Advanced Math (polynomials, rational functions, exponential/logarithmic functions, trigonometry, complex analysis)
- Level: 700
- Answer sequence: ${batchAnswers.join(', ')}
- Calculator: allowed
- Time: ~165 seconds per question

COMPLEXITY: Expert-level mathematical analysis, complex multi-step solutions requiring advanced mathematical reasoning.

ADVANCED MATH TOPICS:
- Complex polynomial operations and factoring
- Rational function analysis and asymptotes
- Exponential and logarithmic equation solving
- Trigonometric identities and advanced applications
- Function composition and transformation analysis

QUESTION FORMAT:
- Use manageable but challenging numbers
- Clear mathematical statements requiring multi-step solutions
- Four distinct numerical or algebraic answer choices
- Focus on advanced mathematical concepts and reasoning

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Advanced mathematical problem requiring expert-level analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Detailed step-by-step mathematical solution showing advanced reasoning..."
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
  console.log('🚀 Completing Targets 17-19 Summary');
  console.log('From previous run:');
  console.log('✅ Target 17: Math Problem Solving 540 (38/39 - 97% success)');
  console.log('✅ Target 18: English Craft and Structure 680 (39/39)');
  console.log('🔄 Target 19: Math Advanced Math 700 (24/39 - completing...)');
  
  const finalCount = await completeAdvancedMath700();
  
  console.log('\n🎉 Targets 17-19 Final Results:');
  console.log(`- Math Problem Solving 540: 38 questions (97% success)`);
  console.log(`- English Craft and Structure 680: 39 questions (complete)`);
  console.log(`- Math Advanced Math 700: ${finalCount} questions`);
  
  const totalBatch = 38 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${619 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);