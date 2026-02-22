import OpenAI from 'openai';
import { storage } from '../server/storage.ts';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Target gaps to fill
const TARGET_GAPS = [
  { level: 500, needed: 4, correctAnswers: ['A', 'B', 'C', 'D'] },
  { level: 540, needed: 9, correctAnswers: ['A', 'A', 'B', 'B', 'C', 'C', 'C', 'D', 'D'] },
  { level: 560, needed: 19, correctAnswers: ['A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D'] },
  { level: 620, needed: 2, correctAnswers: ['B', 'C'] },
  { level: 660, needed: 3, correctAnswers: ['A', 'C', 'D'] }
];

async function generateCommandEvidenceQuestions() {
  console.log('🎯 Generating Command of Evidence diagnostic questions...');
  
  for (const gap of TARGET_GAPS) {
    console.log(`\n📝 Generating ${gap.needed} questions at level ${gap.level}...`);
    
    for (let i = 0; i < gap.needed; i++) {
      const correctChoice = gap.correctAnswers[i];
      
      const prompt = `Create a high-quality SAT English Command of Evidence diagnostic question at difficulty level ${gap.level}.

REQUIREMENTS:
- Create a short passage (60-120 words) on a neutral topic (science, history, arts, everyday scenarios)
- Write a Command of Evidence question asking "Which choice provides the best evidence for..." or similar
- Provide 4 answer choices (A, B, C, D) that quote specific lines from the passage
- The correct answer must be choice ${correctChoice}
- All choices should be similar in length and plausible

DIFFICULTY CALIBRATION FOR LEVEL ${gap.level}:
${gap.level === 500 ? '- Direct evidence; answer text almost word-for-word match with question' :
  gap.level === 540 ? '- Clear evidence requiring scanning 2-3 sentences' :
  gap.level === 560 ? '- Subtle evidence; multiple plausible lines, only one directly supports' :
  gap.level >= 620 ? '- Higher-order inference; evidence connects across paragraph themes' : ''}

OUTPUT FORMAT (JSON):
{
  "passage": "Your 60-120 word passage here...",
  "question": "Your Command of Evidence question stem...",
  "choices": {
    "A": "Quote from passage",
    "B": "Quote from passage", 
    "C": "Quote from passage",
    "D": "Quote from passage"
  },
  "correct_choice": "${correctChoice}",
  "explanation": "Brief explanation of why ${correctChoice} is correct and others are wrong"
}`;

      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" }
        });

        const questionData = JSON.parse(response.choices[0].message.content);
        
        // Insert into database
        const itemData = {
          bank: 'diagnostic', // Legacy field for audit trail
          section: 'english',
          domain: 'Command of Evidence',
          subskill: 'Command of Evidence',
          levelTag: gap.level,
          levelConfidence: 0.95,
          stemHtml: questionData.question,
          stemTex: null,
          passageHtml: questionData.passage,
          choiceA: questionData.choices.A,
          choiceB: questionData.choices.B,
          choiceC: questionData.choices.C,
          choiceD: questionData.choices.D,
          correctChoice: questionData.correct_choice,
          explanationHtml: questionData.explanation,
          workedSolutionTex: null,
          expectedSeconds: gap.level <= 540 ? 90 : gap.level <= 580 ? 120 : 150,
          calculatorAllowed: false,
          seedHash: null,
          source: 'generated',
          version: 1,
          active: true,
          purpose: ['diagnostic'],
          sourceBankAudit: 'diagnostic'
        };

        await storage.addItem(itemData);
        console.log(`✅ Created question ${i + 1}/${gap.needed} at level ${gap.level} (correct: ${correctChoice})`);
        
        // Small delay to respect rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        console.error(`❌ Error generating question ${i + 1} at level ${gap.level}:`, error);
      }
    }
  }
  
  console.log('\n🎉 Command of Evidence question generation complete!');
}

// Run the generation
generateCommandEvidenceQuestions().catch(console.error);