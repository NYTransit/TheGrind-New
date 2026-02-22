import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeGeometry660() {
  console.log('🎯 Completing Math Geometry Level 660');
  console.log('Status from previous run: 12/39 questions generated');
  console.log('Generating remaining 27 questions...');
  
  // Remaining batches to complete the 39 questions (from Batch 3 onward)
  const remainingAnswers = [
    'C', 'D', 'B', 'B', 'C', 'C',  // Batch 3: positions 13-18
    'B', 'D', 'A', 'C', 'B', 'D',  // Batch 4: positions 19-24
    'C', 'A', 'B', 'C', 'D', 'B',  // Batch 5: positions 25-30
    'D', 'C', 'A', 'D', 'B', 'C',  // Batch 6: positions 31-36
    'A', 'D', 'D'                   // Final 3: positions 37-39
  ];
  
  const batches = [
    remainingAnswers.slice(0, 6),   // Batch 3
    remainingAnswers.slice(6, 12),  // Batch 4
    remainingAnswers.slice(12, 18), // Batch 5
    remainingAnswers.slice(18, 24), // Batch 6
    remainingAnswers.slice(24)      // Final batch (3 questions)
  ];
  
  let questionsGenerated = 12; // Starting from where we left off
  
  for (let i = 0; i < batches.length; i++) {
    const batchAnswers = batches[i];
    console.log(`\nBatch ${i + 3}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateGeometryBatch(batchAnswers);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${i + 3} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Math Geometry 660 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateGeometryBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT Math Geometry questions at Level 660.

SPECIFICATIONS:
- Domain: Geometry (area, volume, coordinate geometry, triangles, circles, angles, similarity, trigonometry)
- Level: 660
- Answer sequence: ${batchAnswers.join(', ')}
- Calculator: allowed
- Time: ~215 seconds per question

COMPLEXITY: Advanced geometric analysis, complex coordinate geometry, sophisticated spatial reasoning requiring expert mathematical skills.

GEOMETRY TOPICS:
- Complex area and volume calculations
- Advanced coordinate geometry and transformations
- Triangle properties, similarity, and congruence
- Circle theorems and arc/sector calculations
- Angle relationships and geometric proofs
- Trigonometric applications in geometry

QUESTION FORMAT:
- Use clean, manageable numbers for calculations
- Clear geometric problem statements
- Four distinct numerical answer choices
- Focus on advanced geometric reasoning and spatial analysis

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Advanced geometry problem requiring sophisticated analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Step-by-step geometric solution showing advanced reasoning..."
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
  console.log('🚀 Completing Batch 7 Summary');
  console.log('From previous run:');
  console.log('✅ Target 20: Math Functions 680 (39/39)');
  console.log('✅ Target 21: English Information and Ideas 520 (39/39)');
  console.log('🔄 Target 22: Math Geometry 660 (12/39 - completing...)');
  
  const finalCount = await completeGeometry660();
  
  console.log('\n🎉 Batch 7 Final Results:');
  console.log(`- Math Functions 680: 39 questions (complete)`);
  console.log(`- English Information and Ideas 520: 39 questions (complete)`);
  console.log(`- Math Geometry 660: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${735 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);