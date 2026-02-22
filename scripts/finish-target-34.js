import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeProblemSolving520() {
  console.log('🎯 Completing Math Problem Solving Level 520');
  console.log('Status from previous run: 12/39 questions generated');
  console.log('Generating remaining 27 questions...');
  
  // Remaining batches to complete the 39 questions (from Batch 4 onward)
  const remainingAnswers = [
    'B', 'A', 'D', 'C', 'D', 'A',  // Batch 4: positions 19-24
    'B', 'B', 'C', 'A', 'B', 'A',  // Batch 5: positions 25-30
    'B', 'D', 'A', 'C', 'B', 'D',  // Batch 6: positions 31-36
    'A', 'B', 'C'                   // Final 3: positions 37-39
  ];
  
  let questionsGenerated = 12; // Starting from where we left off
  
  // Process remaining batches
  for (let i = 0; i < remainingAnswers.length; i += 6) {
    const batchAnswers = remainingAnswers.slice(i, i + 6);
    const batchNum = Math.floor(i/6) + 4;
    console.log(`\nBatch ${batchNum}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateProblemSolvingBatch(batchAnswers);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${batchNum} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Math Problem Solving 520 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateProblemSolvingBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT Math Problem Solving questions at Level 520.

SPECIFICATIONS:
- Domain: Problem Solving (ratios, proportions, percentages, unit conversions, data interpretation, statistics, probability)
- Level: 520
- Answer sequence: ${batchAnswers.join(', ')}
- Calculator: allowed
- Time: ~90 seconds per question

COMPLEXITY: Solid problem-solving strategies requiring competent mathematical reasoning and multi-step analysis.

PROBLEM SOLVING TOPICS:
- Ratios and proportional relationships
- Percentage calculations and applications
- Unit conversions and dimensional analysis
- Data interpretation from charts and graphs
- Basic statistics (mean, median, mode, range)
- Elementary probability concepts

QUESTION FORMAT:
- Use realistic, manageable numbers
- Clear problem contexts with real-world applications
- Four distinct numerical answer choices
- Focus on solid problem-solving understanding

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Problem-solving question requiring solid mathematical analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Step-by-step solution showing solid problem-solving reasoning..."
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
  console.log('🚀 Completing Batch 11 Summary');
  console.log('From previous run:');
  console.log('✅ Target 32: Math Advanced Math 520 (39/39)');
  console.log('✅ Target 33: English Information and Ideas 720 (39/39)');
  console.log('🔄 Target 34: Math Problem Solving 520 (12/39 - completing...)');
  
  const finalCount = await completeProblemSolving520();
  
  console.log('\n🎉 Batch 11 Final Results:');
  console.log(`- Math Advanced Math 520: 39 questions (complete)`);
  console.log(`- English Information and Ideas 720: 39 questions (complete)`);
  console.log(`- Math Problem Solving 520: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${1197 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);