import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeCraftStructure580() {
  console.log('🎯 Completing English Craft and Structure Level 580');
  console.log('Status from previous run: 18/39 questions generated');
  console.log('Generating remaining 21 questions...');
  
  // Remaining batches to complete the 39 questions (from Batch 5 onward)
  const remainingAnswers = [
    'B', 'C', 'A', 'C', 'C', 'D',  // Batch 5: positions 25-30
    'B', 'A', 'D', 'A', 'B', 'C',  // Batch 6: positions 31-36
    'B', 'D', 'A'                   // Final 3: positions 37-39
  ];
  
  let questionsGenerated = 18; // Starting from where we left off
  
  // Process remaining batches
  for (let i = 0; i < remainingAnswers.length; i += 6) {
    const batchAnswers = remainingAnswers.slice(i, i + 6);
    const batchNum = Math.floor(i/6) + 5;
    console.log(`\nBatch ${batchNum}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateCraftStructureBatch(batchAnswers);
      questionsGenerated += questions.length;
      console.log(`Generated ${questions.length}, Total: ${questionsGenerated}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${batchNum} failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ English Craft and Structure 580 Complete: ${questionsGenerated}/39 questions`);
  return questionsGenerated;
}

async function generateCraftStructureBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT English Craft and Structure questions at Level 580.

SPECIFICATIONS:
- Domain: Craft and Structure (advanced text structure, complex purpose, sophisticated arguments)
- Level: 580 (advanced structural complexity)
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

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" }
  });

  const result = JSON.parse(response.choices[0].message.content);
  return result.questions?.slice(0, batchAnswers.length) || [];
}

async function main() {
  console.log('🚀 Completing Batch 13 Summary');
  console.log('From previous run:');
  console.log('✅ Target 38: English Information and Ideas 580 (39/39)');
  console.log('✅ Target 39: Math Advanced Math 580 (39/39)');
  console.log('🔄 Target 40: English Craft and Structure 580 (18/39 - completing...)');
  
  const finalCount = await completeCraftStructure580();
  
  console.log('\n🎉 Batch 13 Final Results:');
  console.log(`- English Information and Ideas 580: 39 questions (complete)`);
  console.log(`- Math Advanced Math 580: 39 questions (complete)`);
  console.log(`- English Craft and Structure 580: ${finalCount} questions`);
  
  const totalBatch = 39 + 39 + finalCount;
  console.log(`\nBatch Total: ${totalBatch}/117 questions`);
  console.log(`Overall Progress: ${1425 + totalBatch}/3,882 questions`);
  console.log('Ready for database insertion');
}

main().catch(console.error);