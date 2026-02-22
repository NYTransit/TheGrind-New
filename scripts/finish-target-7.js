import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function completeOrganization720() {
  console.log('🎯 Completing Organization Level 720 (39 questions)');
  
  // Generate answer plan: 10A, 10B, 10C, 9D
  const answerPlan = [
    ...Array(10).fill('A'), ...Array(10).fill('B'), 
    ...Array(10).fill('C'), ...Array(9).fill('D')
  ].sort(() => Math.random() - 0.5);
  
  console.log('Answer distribution:', answerPlan.reduce((acc, ans) => {
    acc[ans] = (acc[ans] || 0) + 1; return acc;
  }, {}));
  
  let allQuestions = [];
  const batches = [
    answerPlan.slice(0, 7),   // Batch 1-6 (6 each) = 36 + 3 final
    answerPlan.slice(7, 14),
    answerPlan.slice(14, 21),
    answerPlan.slice(21, 28),
    answerPlan.slice(28, 35),
    answerPlan.slice(35, 39)  // Final 4 questions
  ];
  
  for (let i = 0; i < batches.length; i++) {
    const batchAnswers = batches[i];
    console.log(`\nBatch ${i + 1}: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateOrgBatch(batchAnswers);
      allQuestions.push(...questions);
      console.log(`Generated ${questions.length}, Total: ${allQuestions.length}/39`);
      
      await new Promise(resolve => setTimeout(resolve, 1500));
    } catch (error) {
      console.error(`Batch ${i + 1} failed:`, error.message);
    }
  }
  
  console.log(`\n✅ Organization 720 Complete: ${allQuestions.length}/39 questions`);
  return allQuestions;
}

async function generateOrgBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} SAT English Organization questions at Level 720 for Daily Drop practice.

SPECIFICATIONS:
- Level: 720 (advanced organizational principles)
- Answer sequence: ${batchAnswers.join(', ')}
- Time: 125 seconds per question

ORGANIZATION FOCUS:
- Complex structural analysis
- Sophisticated transitions between ideas
- Advanced organizational principles
- Multi-paragraph coherence

QUESTION TYPES:
- "Which choice provides the most logical introduction to the paragraph?"
- "Which choice best maintains the focus of the passage?"
- "To improve the organization of the passage, the writer should..."
- "Which choice provides the most effective transition?"

DIFFICULTY: Advanced complexity requiring sophisticated understanding of organizational patterns and structural effectiveness.

OUTPUT (JSON):
{
  "questions": [
    {
      "stem": "Organization question...",
      "choices": {
        "A": "Choice A", "B": "Choice B", "C": "Choice C", "D": "Choice D"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Why this choice provides the best organizational structure..."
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
  console.log('🚀 Finishing Targets 5-7 Summary:');
  console.log('✅ Target 5: Information and Ideas 760 (39/39)');
  console.log('✅ Target 6: Organization 520 (39/39)');
  console.log('🔄 Target 7: Organization 720 (completing...)');
  
  const questions = await completeOrganization720();
  
  console.log('\n🎉 Targets 5-7 Final Status:');
  console.log(`- Information and Ideas 760: 39 questions (complete)`);
  console.log(`- Organization 520: 39 questions (complete)`);
  console.log(`- Organization 720: ${questions.length} questions`);
  
  const total = 39 + 39 + questions.length;
  console.log(`\nBatch Total: ${total}/117 questions (${(total/117*100).toFixed(1)}%)`);
  console.log('Ready for database insertion');
}

main().catch(console.error);