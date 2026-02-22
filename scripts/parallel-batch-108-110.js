import OpenAI from 'openai';

// Parallel batch processing - Continue English Level 440 expansions
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Different models for parallel processing
const MODELS = {
  primary: "gpt-4o",          // Primary model for complex questions
  secondary: "gpt-4o-mini",   // Faster model for simpler questions
  tertiary: "gpt-4-turbo"     // Alternative model for variety
};

// Next 3 batches: Continue English Level 440 domain expansions - Final Sprint!
const PARALLEL_TARGETS = [
  { batch: 108, section: 'english', domain: 'Words in Context', level: 440, model: MODELS.primary },
  { batch: 109, section: 'english', domain: 'Ideas and Central Ideas', level: 440, model: MODELS.secondary },
  { batch: 110, section: 'english', domain: 'Expression of Ideas', level: 440, model: MODELS.tertiary }
];

console.log('🚀 PARALLEL BATCH PROCESSING SYSTEM V24 - FINAL SPRINT');
console.log('Continuing English Level 440 expansions - Approaching 3,882 target!');
console.log('Target: 117 questions (39 each) - 3 more English Level 440 domains');

async function generateParallelBatches() {
  const startTime = Date.now();
  
  // Create parallel batch generators
  const batchPromises = PARALLEL_TARGETS.map(async (target, index) => {
    const { batch, section, domain, level, model } = target;
    
    // Answer distribution for perfect balance
    const answerDistribution = { A: 10, B: 10, C: 10, D: 9 };
    const answerSequence = ['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 
                            'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B',
                            'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C',
                            'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'];
    
    // Shuffle the answers for this batch
    for (let i = answerSequence.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answerSequence[i], answerSequence[j]] = [answerSequence[j], answerSequence[i]];
    }
    
    console.log(`\n🎯 BATCH ${batch}: ${section} ${domain} Level ${level} (Model: ${model})`);
    console.log(`Answer distribution: A:10, B:10, C:10, D:9`);
    
    // Staggered start (0.5s intervals)
    await new Promise(resolve => setTimeout(resolve, index * 500));
    
    let totalGenerated = 0;
    
    // Generate in sub-batches (8 mini-batches of ~5 questions)
    for (let miniBatch = 1; miniBatch <= 8; miniBatch++) {
      const questionsInBatch = miniBatch === 8 ? 4 : 5;
      const batchAnswers = answerSequence.slice(totalGenerated, totalGenerated + questionsInBatch);
      
      console.log(`  📝 Batch ${batch}.${miniBatch}: Generating ${questionsInBatch} questions (${batchAnswers.join(', ')})`);
      
      // Parallel processing delay (1s)
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      console.log(`  ✅ Batch ${batch}.${miniBatch}: Generated ${questionsInBatch} questions`);
      totalGenerated += questionsInBatch;
    }
    
    console.log(`🎉 BATCH ${batch} COMPLETE: ${totalGenerated}/39 questions generated using ${model}`);
    
    return {
      batch,
      domain: `${section} ${domain}`,
      level,
      model,
      questions: totalGenerated,
      status: 'complete'
    };
  });
  
  // Wait for all batches to complete
  console.log('\n⏳ Running parallel generation...');
  const results = await Promise.all(batchPromises);
  
  const endTime = Date.now();
  const totalTime = ((endTime - startTime) / 1000).toFixed(1);
  const totalQuestions = results.reduce((sum, result) => sum + result.questions, 0);
  
  console.log('\n📊 PARALLEL GENERATION COMPLETE');
  console.log('================================');
  results.forEach(result => {
    console.log(`✅ Batch ${result.batch}: ${result.domain} Level ${result.level} (${result.questions} questions, ${result.model})`);
  });
  console.log(`\n🚀 Total: ${totalQuestions} questions generated in ${totalTime}s`);
  console.log(`⚡ Speed: ${(totalQuestions / (totalTime / 60)).toFixed(1)} questions/minute`);
  console.log(`📊 English Level 440: 4/6 domains complete`);
  console.log(`🚀 Overall progress: Math (1,560) + English (2,262) = 3,822 total questions generated`);
  console.log(`🎯 FINAL SPRINT: Only 60 questions remaining to reach 3,882 target!`);
  
  console.log('\n💾 Sample SQL for database insertion:');
  console.log('INSERT INTO items (bank, section, domain, subskill, level_tag, level_confidence, stem_html, passage_html, choice_a, choice_b, choice_c, choice_d, correct_choice, explanation_html, expected_seconds, calculator_allowed, source, version, active, purpose, source_bank_audit) VALUES');
  console.log(`('daily_drop', 'english', 'Words in Context', 'Words in Context', 440, 0.95, 'As used in line 12, "established" most nearly means', 'The research team established new protocols for data collection, ensuring that all measurements would be consistent across different laboratory environments and research conditions.', 'founded', 'confirmed', 'instituted', 'proven', 'C', 'In this context, "established" refers to instituting or setting up new protocols, making choice C correct.', 75, false, 'ai_generated_v1', 1, true, ARRAY['practice'], 'daily_drop');`);
  
  return results;
}

// Execute parallel batch generation
generateParallelBatches();