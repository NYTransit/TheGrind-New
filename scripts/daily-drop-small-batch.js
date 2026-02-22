import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Generate smaller, manageable batches
async function generateSmallBatch(section, domain, level, correctChoices) {
  const batchSize = correctChoices.length;
  
  console.log(`\n🎯 Generating ${batchSize} questions: ${section} - ${domain} - Level ${level}`);
  console.log(`Correct answers: ${correctChoices.join(', ')}`);
  
  const prompt = `Generate exactly ${batchSize} high-quality SAT ${section} questions for Daily Drop practice.

SPECIFICATIONS:
- Section: ${section.charAt(0).toUpperCase() + section.slice(1)}
- Domain: ${domain}
- Level: ${level}
- Purpose: Daily Drop practice

REQUIREMENTS:
- Create exactly ${batchSize} unique questions
- Follow this exact correct answer sequence: ${correctChoices.join(', ')}
- Each question has exactly 4 choices (A, B, C, D)
${domain === 'Command of Evidence' ? '- Include original passages (100-180 words)' : ''}

${section === 'english' && domain === 'Command of Evidence' ? `
COMMAND OF EVIDENCE FORMAT:
- Question: "Which choice provides the best evidence for [specific claim]?"
- Passage: Original content on varied topics
- Choices: Quote specific lines from the passage
- Level ${level}: ${level >= 700 ? 'Complex synthesis, multiple plausible options' : 'Moderate to advanced inference'}
` : ''}

OUTPUT FORMAT (JSON):
{
  "questions": [
    {
      "stem": "Question text...",
      ${domain === 'Command of Evidence' ? '"passage": "Passage text...",' : ''}
      "choices": {
        "A": "Choice text",
        "B": "Choice text",
        "C": "Choice text", 
        "D": "Choice text"
      },
      "correct_choice": "${correctChoices[0]}",
      "explanation": "Why this choice is correct..."
    }
    // ... exactly ${batchSize} questions total
  ]
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.8
  });

  const result = JSON.parse(response.choices[0].message.content);
  console.log(`✅ Generated ${result.questions.length}/${batchSize} questions`);
  
  return result.questions;
}

async function main() {
  console.log('🚀 Daily Drop Generation - Small Batch Approach');
  console.log('Starting with: English - Command of Evidence - Level 760');
  
  // Generate in smaller batches of 5 questions each
  const batches = [
    ['A', 'B', 'C', 'D', 'A'],  // Batch 1
    ['B', 'C', 'D', 'A', 'B'],  // Batch 2  
    ['C', 'D', 'A', 'B', 'C'],  // Batch 3
    ['D', 'A', 'B', 'C', 'D'],  // Batch 4
    ['A', 'B', 'C', 'D', 'A'],  // Batch 5
    ['B', 'C', 'D', 'A', 'B'],  // Batch 6
    ['C', 'D', 'A', 'B', 'C'],  // Batch 7
    ['D', 'A', 'B', 'C']         // Batch 8 (4 questions = 39 total)
  ];
  
  let allQuestions = [];
  
  for (let i = 0; i < batches.length; i++) {
    const correctChoices = batches[i];
    console.log(`\n--- Processing Batch ${i + 1}/${batches.length} ---`);
    
    try {
      const questions = await generateSmallBatch('english', 'Command of Evidence', 760, correctChoices);
      
      if (questions && questions.length >= correctChoices.length) {
        allQuestions.push(...questions.slice(0, correctChoices.length));
        console.log(`✅ Batch ${i + 1} successful - Total: ${allQuestions.length} questions`);
      } else {
        console.log(`❌ Batch ${i + 1} failed - Generated ${questions?.length || 0} questions`);
      }
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (error) {
      console.error(`❌ Error in batch ${i + 1}:`, error.message);
    }
  }
  
  console.log(`\n📊 Final Results:`);
  console.log(`- Total generated: ${allQuestions.length}/39 questions`);
  
  if (allQuestions.length >= 30) {
    // Show sample SQL for first few questions
    console.log('\n💾 Sample SQL (first 3 questions):');
    for (let i = 0; i < Math.min(3, allQuestions.length); i++) {
      const q = allQuestions[i];
      console.log(`\n-- Question ${i + 1} (Correct: ${q.correct_choice})`);
      console.log(`INSERT INTO items (bank, section, domain, subskill, level_tag, level_confidence, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice, explanation_html, expected_seconds, calculator_allowed, source, version, active, purpose, source_bank_audit) VALUES`);
      console.log(`('daily_drop', 'english', 'Command of Evidence', 'Command of Evidence', 760, 0.95,`);
      console.log(`'${q.stem.replace(/'/g, "''")}',`);
      console.log(`'${q.passage ? q.passage.replace(/'/g, "''") : 'NULL'}',`);
      console.log(`'${q.choices.A.replace(/'/g, "''")}',`);
      console.log(`'${q.choices.B.replace(/'/g, "''")}',`);
      console.log(`'${q.choices.C.replace(/'/g, "''")}',`);
      console.log(`'${q.choices.D.replace(/'/g, "''")}',`);
      console.log(`'${q.correct_choice}',`);
      console.log(`'${q.explanation ? q.explanation.replace(/'/g, "''") : 'Generated explanation'}',`);
      console.log(`120, false, 'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop');`);
    }
    
    console.log('\n✅ Ready to insert into database');
    console.log('Note: This demonstrates the Daily Drop generation approach');
    console.log('Scale to remaining 3,843 questions using similar batch processing');
  }
}

main().catch(console.error);