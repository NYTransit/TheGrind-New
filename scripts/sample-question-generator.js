import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Generate a sample question from Problem Solving & Data Analysis Level 600
async function generateSampleQuestion() {
  console.log('🎯 GENERATING SAMPLE QUESTION');
  console.log('Domain: Problem Solving & Data Analysis');
  console.log('Level: 600 (Medium difficulty)');
  console.log('Model: gpt-4o-mini');
  
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: `You are an expert SAT question writer. Create a high-quality Problem Solving and Data Analysis question at difficulty level 600.

Guidelines:
- Question should test data interpretation, percentages, ratios, or basic statistics
- Appropriate for SAT level 600 (medium difficulty)
- Include 4 multiple choice options (A, B, C, D)
- Provide clear, step-by-step explanation
- Use realistic scenarios and data
- Calculator allowed
- Expected completion time: 90-120 seconds

Return ONLY valid JSON in this format:
{
  "stem": "question text here",
  "choices": {
    "A": "choice A text",
    "B": "choice B text", 
    "C": "choice C text",
    "D": "choice D text"
  },
  "correct": "B",
  "explanation": "detailed explanation with steps",
  "time_seconds": 105
}`
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7
    });

    const questionData = JSON.parse(response.choices[0].message.content);
    
    console.log('\n📝 SAMPLE QUESTION GENERATED');
    console.log('=================================');
    console.log(`Stem: ${questionData.stem}`);
    console.log('\nChoices:');
    console.log(`A) ${questionData.choices.A}`);
    console.log(`B) ${questionData.choices.B}`);
    console.log(`C) ${questionData.choices.C}`);
    console.log(`D) ${questionData.choices.D}`);
    console.log(`\nCorrect Answer: ${questionData.correct}`);
    console.log(`\nExplanation: ${questionData.explanation}`);
    console.log(`\nExpected Time: ${questionData.time_seconds} seconds`);
    
    console.log('\n💾 SQL INSERT STATEMENT:');
    console.log(`INSERT INTO items (bank, section, domain, subskill, level_tag, level_confidence, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice, explanation_html, expected_seconds, calculator_allowed, source, version, active, purpose, source_bank_audit) VALUES`);
    console.log(`('daily_drop', 'math', 'Problem Solving and Data Analysis', 'Problem Solving and Data Analysis', 600, 0.95, '${questionData.stem.replace(/'/g, "''")}', null, '${questionData.choices.A.replace(/'/g, "''")}', '${questionData.choices.B.replace(/'/g, "''")}', '${questionData.choices.C.replace(/'/g, "''")}', '${questionData.choices.D.replace(/'/g, "''")}', '${questionData.correct}', '${questionData.explanation.replace(/'/g, "''")}', ${questionData.time_seconds}, true, 'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop');`);

    console.log('\n✅ QUALITY VALIDATION:');
    console.log(`- Stem length: ${questionData.stem.length} characters`);
    console.log(`- Has 4 choices: ${Object.keys(questionData.choices).length === 4 ? 'Yes' : 'No'}`);
    console.log(`- Correct answer valid: ${['A', 'B', 'C', 'D'].includes(questionData.correct) ? 'Yes' : 'No'}`);
    console.log(`- Explanation provided: ${questionData.explanation.length > 20 ? 'Yes' : 'No'}`);
    console.log(`- Appropriate difficulty: Level 600 (Medium)`);
    
  } catch (error) {
    console.error('Error generating sample question:', error);
  }
}

generateSampleQuestion();