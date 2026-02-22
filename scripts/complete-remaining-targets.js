import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Complete the 3rd target that was interrupted
async function generateInformationIdeas640() {
  console.log('🚀 Completing TARGET 3/3: Information and Ideas - Level 640');
  console.log('Generating 39 questions in focused batches');
  
  // Generate balanced answer distribution
  const answerPlan = [
    ...Array(10).fill('A'),
    ...Array(10).fill('B'),
    ...Array(10).fill('C'), 
    ...Array(9).fill('D')
  ].sort(() => Math.random() - 0.5);
  
  console.log('Answer distribution:', answerPlan.reduce((acc, ans) => {
    acc[ans] = (acc[ans] || 0) + 1;
    return acc;
  }, {}));
  
  let allQuestions = [];
  const batches = [
    answerPlan.slice(0, 5),   // Batch 1
    answerPlan.slice(5, 10),  // Batch 2  
    answerPlan.slice(10, 15), // Batch 3
    answerPlan.slice(15, 20), // Batch 4
    answerPlan.slice(20, 25), // Batch 5
    answerPlan.slice(25, 30), // Batch 6
    answerPlan.slice(30, 35), // Batch 7
    answerPlan.slice(35, 39)  // Batch 8 (final 4)
  ];
  
  for (let i = 0; i < batches.length; i++) {
    const batchAnswers = batches[i];
    console.log(`\n🎯 Batch ${i + 1}/8: Information and Ideas - Level 640`);
    console.log(`Generating ${batchAnswers.length} questions: ${batchAnswers.join(', ')}`);
    
    try {
      const questions = await generateInformationIdeasBatch(batchAnswers);
      if (questions) {
        allQuestions.push(...questions);
        console.log(`✅ Generated ${questions.length} questions`);
        console.log(`Progress: ${allQuestions.length}/39 questions`);
      }
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (error) {
      console.error(`❌ Batch ${i + 1} failed:`, error.message);
    }
  }
  
  console.log(`\n📊 Information and Ideas Summary: ${allQuestions.length}/39 questions generated`);
  
  if (allQuestions.length > 0) {
    const sample = allQuestions[0];
    console.log('\n💾 Sample SQL:');
    console.log(`('daily_drop', 'english', 'Information and Ideas', 'Information and Ideas', 640, 0.95,`);
    console.log(`'${sample.stem.replace(/'/g, "''")}',`);
    console.log(`'${sample.passage ? sample.passage.substring(0, 100).replace(/'/g, "''") : 'NULL'}...',`);
    console.log(`'${sample.choices.A.substring(0, 50).replace(/'/g, "''")}...',`);
    console.log(`'${sample.correct_choice}', '${sample.explanation.substring(0, 80).replace(/'/g, "''")}...',`);
    console.log(`${125}, false, 'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop')`);
  }
  
  return allQuestions;
}

async function generateInformationIdeasBatch(batchAnswers) {
  const prompt = `Generate exactly ${batchAnswers.length} high-quality SAT English Information and Ideas questions for Daily Drop practice.

TARGET SPECIFICATIONS:
- Domain: Information and Ideas
- Level: 640
- Purpose: Daily Drop practice
- Expected Time: 125 seconds per question
- Difficulty: Complex inference, multi-layered analysis, sophisticated comprehension

ANSWER SEQUENCE (MUST FOLLOW EXACTLY):
${batchAnswers.map((ans, i) => `Question ${i + 1}: Correct choice ${ans}`).join('\n')}

DOMAIN FOCUS: Questions about main ideas, supporting details, inferences, and comprehensive analysis

PASSAGE REQUIREMENTS:
- Include original passages (140-200 words)
- Use sophisticated topics: advanced science, complex literature, nuanced historical analysis
- Require multi-sentence synthesis and complex reasoning
- No copyrighted content

QUESTION FORMAT:
- Stem examples: "According to the passage", "The passage suggests that", "Which statement best summarizes"
- Focus on information and ideas analysis
- Choices should test different levels of comprehension and inference

DIFFICULTY CALIBRATION FOR LEVEL 640:
Complex inference, multi-layered analysis, sophisticated comprehension. Questions require synthesis from multiple parts of passage and deep understanding.

OUTPUT FORMAT (JSON):
{
  "questions": [
    {
      "stem": "Question text here...",
      "passage": "Sophisticated original passage text...",
      "choices": {
        "A": "Choice A text",
        "B": "Choice B text", 
        "C": "Choice C text",
        "D": "Choice D text"
      },
      "correct_choice": "${batchAnswers[0]}",
      "explanation": "Detailed explanation of correct analysis..."
    }
  ]
}

Generate exactly ${batchAnswers.length} questions with the specified answer sequence.`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.8
  });

  const result = JSON.parse(response.choices[0].message.content);
  
  if (!result.questions || result.questions.length < batchAnswers.length) {
    console.log(`❌ Expected ${batchAnswers.length}, got ${result.questions?.length || 0}`);
    return null;
  }
  
  return result.questions.slice(0, batchAnswers.length);
}

async function main() {
  console.log('🎯 Completing Next 3 Targets Summary');
  console.log('Status from previous run:');
  console.log('✅ Target 1: Craft and Structure Level 760 (34/39 - 87% complete)');
  console.log('✅ Target 2: Expression of Ideas Level 520 (39/39 - 100% complete)');
  console.log('🔄 Target 3: Information and Ideas Level 640 (0/39 - needs completion)');
  
  const questions = await generateInformationIdeas640();
  
  console.log('\n🎉 Next 3 Targets Final Status:');
  console.log(`- Craft and Structure 760: 34 questions (needs 5 more)`);
  console.log(`- Expression of Ideas 520: 39 questions (complete)`);
  console.log(`- Information and Ideas 640: ${questions.length} questions`);
  
  const totalCompleted = 34 + 39 + questions.length;
  console.log(`\nTotal from 3 targets: ${totalCompleted}/117 questions (${(totalCompleted/117*100).toFixed(1)}%)`);
  console.log('Ready for database insertion and next batch of targets');
}

main().catch(console.error);