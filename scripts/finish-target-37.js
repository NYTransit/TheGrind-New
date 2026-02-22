import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeGeometry520() {
  console.log('🎯 Completing Math Geometry Level 520');
  console.log('Status from previous run: 6/39 questions generated');
  console.log('Generating remaining 33 questions...');
  
  // Complete the remaining batches (from Batch 2 onward)
  // Answer plan: A:10, B:10, C:10, D:9 (already started with A,C,B,B,D,D in Batch 1)
  const remainingAnswers = [
    'A', 'C', 'B', 'B', 'A', 'D',  // Batch 2: positions 7-12
    'C', 'A', 'A', 'C', 'B', 'D',  // Batch 3: positions 13-18
    'C', 'B', 'A', 'A', 'C', 'B',  // Batch 4: positions 19-24
    'D', 'B', 'C', 'A', 'C', 'B',  // Batch 5: positions 25-30
    'A', 'B', 'D', 'C', 'C', 'A',  // Batch 6: positions 31-36
    'B', 'D', 'D'                   // Final 3: positions 37-39
  ];
  
  let questionsGenerated = 6; // Starting from where we left off
  
  // Process remaining batches
  for (let i = 0; i < remainingAnswers.length; i += 6) {
    const batchAnswers = remainingAnswers.slice(i, i + 6);
    const batchNum = Math.floor(i/6) + 2;
    console.log(`\nBatch ${batchNum}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateGeometryBatch(batchAnswers);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${batchNum} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Math Geometry 520 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateGeometryBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT Math Geometry questions at Level 520.

SPECIFICATIONS:
- Domain: Geometry (area, volume, coordinate geometry, triangles, circles, angles, similarity, trigonometry)
- Level: 520
- Answer sequence: ${batchAnswers.join(', ')}
- Calculator: allowed
- Time: ~90 seconds per question

COMPLEXITY: Solid geometric reasoning and competent spatial analysis requiring foundational understanding of geometric principles.

GEOMETRY TOPICS:
- Area and perimeter calculations
- Basic volume computations
- Coordinate geometry fundamentals
- Triangle properties and relationships
- Circle properties and calculations
- Angle relationships and basic trigonometry

QUESTION FORMAT:
- Use clean, manageable numbers for calculations
- Clear geometric problem statements
- Four distinct numerical answer choices
- Focus on solid geometric understanding

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Geometry problem requiring solid spatial analysis...",
      "choices": {
        "A": "Answer A", "B": "Answer B", "C": "Answer C", "D": "Answer D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Step-by-step geometric solution showing solid reasoning..."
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
  console.log('🚀 Completing Batch 12 Summary');
  console.log('From previous run:');
  console.log('✅ Target 35: English Craft and Structure 720 (39/39)');
  console.log('✅ Target 36: Math Functions 520 (39/39)');
  console.log('🔄 Target 37: Math Geometry 520 (6/39 - completing...)');
  
  const finalCount = await completeGeometry520();
  
  console.log('\n🎉 Batch 12 Final Results:');
  console.log(`- English Craft and Structure 720: 39 questions (complete)`);
  console.log(`- Math Functions 520: 39 questions (complete)`);
  console.log(`- Math Geometry 520: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${1308 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);