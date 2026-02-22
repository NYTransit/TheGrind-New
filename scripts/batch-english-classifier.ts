#!/usr/bin/env tsx

/**
 * Batch English Classification - 250 questions per batch using GPT-4 Turbo
 */

import OpenAI from 'openai';

async function batchEnglishClassifier() {
  console.log('=== BATCH ENGLISH CLASSIFICATION - 250 QUESTIONS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, sql } = await import('drizzle-orm');

  // 4 Main SAT English Domains
  const SAT_ENGLISH_DOMAINS = [
    'Reading Comprehension',
    'Vocabulary in Context', 
    'Writing Conventions',
    'Expression of Ideas'
  ];

  const BATCH_SIZE = 250;

  try {
    // Get total unclassified English questions
    const totalUnclassified = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'english'
      AND (subskill IS NULL OR subskill = '' OR subskill NOT IN (
        'Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'
      ))
    `);

    const totalCount = totalUnclassified.rows[0].count;
    const totalBatches = Math.ceil(totalCount / BATCH_SIZE);
    
    console.log(`Total unclassified English questions: ${totalCount}`);
    console.log(`Processing in ${totalBatches} batches of ${BATCH_SIZE} questions\n`);

    let totalProcessed = 0;
    let totalClassified = 0;

    // Process each batch
    for (let batchNum = 1; batchNum <= totalBatches; batchNum++) {
      console.log(`\n🚀 STARTING BATCH ${batchNum}/${totalBatches}`);
      
      // Get batch of unclassified questions
      const batchQuestions = await db.select({
        id: items.id,
        stemHtml: items.stemHtml,
        passageHtml: items.passageHtml,
        choiceA: items.choiceA,
        choiceB: items.choiceB,
        choiceC: items.choiceC,
        choiceD: items.choiceD,
        subskill: items.subskill
      }).from(items)
        .where(sql`section = 'english' AND (subskill IS NULL OR subskill = '' OR subskill NOT IN (
          'Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'
        ))`)
        .limit(BATCH_SIZE);

      if (batchQuestions.length === 0) {
        console.log('✅ No more unclassified questions found!');
        break;
      }

      console.log(`Processing ${batchQuestions.length} questions in batch ${batchNum}`);
      
      const batchStart = Date.now();
      let batchProcessed = 0;
      let batchClassified = 0;
      let batchErrors = 0;

      // Process in smaller chunks within batch
      const CHUNK_SIZE = 3;
      
      for (let i = 0; i < batchQuestions.length; i += CHUNK_SIZE) {
        const chunk = batchQuestions.slice(i, i + CHUNK_SIZE);
        
        const promises = chunk.map(async (question) => {
          try {
            const questionText = question.passageHtml 
              ? `Passage: ${question.passageHtml.substring(0, 400)}...\n\nQuestion: ${question.stemHtml}`
              : `Question: ${question.stemHtml}`;

            const prompt = `Classify this SAT English question into one of the 4 main domains.

${questionText}

A) ${question.choiceA}
B) ${question.choiceB}
C) ${question.choiceC}
D) ${question.choiceD}

Current domain: ${question.subskill || 'Unclassified'}

4 SAT English Domains:

1. Reading Comprehension
   - Main ideas and details from passages
   - Inferences and conclusions
   - Author's purpose and tone
   - Text structure and organization
   - Comparing passages or viewpoints

2. Vocabulary in Context
   - Word meanings in context
   - Multiple meanings of words
   - Connotation and word choice
   - Technical terminology
   - Context clues

3. Writing Conventions
   - Grammar and usage
   - Punctuation and mechanics
   - Sentence structure
   - Subject-verb agreement
   - Verb tenses and forms

4. Expression of Ideas
   - Essay organization and structure
   - Paragraph transitions and flow
   - Thesis development
   - Evidence and support
   - Clarity and conciseness
   - Audience and purpose

Choose the MOST specific domain that fits this question type.

JSON: {"domain": "exact_domain_name", "confidence": 0.95, "reasoning": "brief explanation"}`;

            const response = await openai.chat.completions.create({
              model: "gpt-4-turbo",
              messages: [{ role: "user", content: prompt }],
              response_format: { type: "json_object" },
              temperature: 0.1,
              max_tokens: 150
            });

            const result = JSON.parse(response.choices[0].message.content!);
            
            if (SAT_ENGLISH_DOMAINS.includes(result.domain) && result.confidence >= 0.85) {
              await db.update(items)
                .set({ subskill: result.domain })
                .where(eq(items.id, question.id));
              
              return { 
                type: 'classified', 
                id: question.id, 
                domain: result.domain,
                reasoning: result.reasoning 
              };
            } else {
              return { type: 'low_confidence', id: question.id };
            }
            
          } catch (error) {
            return { type: 'error', id: question.id, error: error.message };
          }
        });

        const results = await Promise.all(promises);
        
        results.forEach(result => {
          batchProcessed++;
          totalProcessed++;
          
          if (result.type === 'classified') {
            batchClassified++;
            totalClassified++;
          } else if (result.type === 'error') {
            batchErrors++;
          }
        });

        // Progress within batch
        if (batchProcessed % 25 === 0) {
          const progress = Math.round((batchProcessed / batchQuestions.length) * 100);
          console.log(`  Batch ${batchNum} progress: ${batchProcessed}/${batchQuestions.length} (${progress}%)`);
        }

        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 150));
      }

      const batchTime = (Date.now() - batchStart) / 1000;
      const batchRate = batchProcessed / batchTime;
      
      console.log(`\n✅ BATCH ${batchNum} COMPLETE`);
      console.log(`Processed: ${batchProcessed} | Classified: ${batchClassified} | Errors: ${batchErrors}`);
      console.log(`Time: ${Math.round(batchTime)}s | Rate: ${batchRate.toFixed(1)}/sec`);
      console.log(`Success rate: ${Math.round((batchClassified / batchProcessed) * 100)}%`);
      
      // Overall progress
      console.log(`\n📊 OVERALL PROGRESS: ${totalClassified} questions classified`);
    }

    console.log('\n🎯 ENGLISH BATCH CLASSIFICATION COMPLETE!');
    console.log(`Total processed: ${totalProcessed}`);
    console.log(`Total classified: ${totalClassified}`);
    
    // Final verification
    const remainingUnclassified = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'english'
      AND (subskill IS NULL OR subskill = '' OR subskill NOT IN (
        'Reading Comprehension', 'Vocabulary in Context', 'Writing Conventions', 'Expression of Ideas'
      ))
    `);

    console.log(`Remaining unclassified: ${remainingUnclassified.rows[0].count} questions`);

  } catch (error) {
    console.error('Error in batch English classification:', error);
  }
}

batchEnglishClassifier().catch(console.error);