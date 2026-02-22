#!/usr/bin/env tsx

/**
 * Classify English questions into 4 main SAT domains using GPT-4
 */

import OpenAI from 'openai';

async function classifyEnglishDomains() {
  console.log('=== CLASSIFYING ENGLISH QUESTIONS - GPT-4 ===\n');
  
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

  try {
    // Get all English questions that need classification
    console.log('Loading English questions for domain classification...');
    
    const englishQuestions = await db.select({
      id: items.id,
      stemHtml: items.stemHtml,
      passageHtml: items.passageHtml,
      choiceA: items.choiceA,
      choiceB: items.choiceB,
      choiceC: items.choiceC,
      choiceD: items.choiceD,
      subskill: items.subskill
    }).from(items)
      .where(eq(items.section, 'english'))
      .limit(4000); // Process all English questions

    console.log(`Found ${englishQuestions.length} English questions to classify`);
    console.log('Using GPT-4 for comprehensive content analysis\n');

    const startTime = Date.now();
    let processed = 0;
    let classified = 0;
    let errors = 0;

    // Track domain distribution
    const domainCounts: Record<string, number> = {};
    SAT_ENGLISH_DOMAINS.forEach(domain => domainCounts[domain] = 0);

    // Process in batches
    const BATCH_SIZE = 5;

    for (let i = 0; i < englishQuestions.length; i += BATCH_SIZE) {
      const batch = englishQuestions.slice(i, i + BATCH_SIZE);
      
      const promises = batch.map(async (question) => {
        try {
          // Handle passage-based vs standalone questions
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
            model: "gpt-4-turbo", // Using GPT-4 Turbo (supports JSON and higher rate limits)
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            temperature: 0.1,
            max_tokens: 150
          });

          const result = JSON.parse(response.choices[0].message.content!);
          
          if (SAT_ENGLISH_DOMAINS.includes(result.domain) && result.confidence >= 0.85) {
            // Apply classification
            await db.update(items)
              .set({ subskill: result.domain })
              .where(eq(items.id, question.id));
            
            domainCounts[result.domain]++;
            
            return {
              type: 'classified',
              id: question.id,
              domain: result.domain,
              confidence: result.confidence,
              reasoning: result.reasoning
            };
            
          } else {
            return {
              type: 'low_confidence',
              id: question.id,
              suggested: result.domain,
              confidence: result.confidence
            };
          }
          
        } catch (error) {
          return {
            type: 'error',
            id: question.id,
            error: error.message
          };
        }
      });

      const results = await Promise.all(promises);
      
      results.forEach(result => {
        processed++;
        
        if (result.type === 'classified') {
          classified++;
          if (classified % 100 === 0) {
            console.log(`✅ [${processed}] ${result.id}: ${result.domain} (${Math.round(result.confidence * 100)}%) - ${result.reasoning.substring(0, 50)}...`);
          }
        } else if (result.type === 'error') {
          errors++;
          console.log(`❌ [${processed}] ${result.id}: ${result.error}`);
        } else {
          console.log(`⚠️ [${processed}] ${result.id}: Low confidence (${Math.round(result.confidence * 100)}%)`);
        }
      });

      // Progress updates
      if (processed % 200 === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const rate = processed / elapsed;
        const remaining = englishQuestions.length - processed;
        const eta = Math.round(remaining / rate / 60);
        
        console.log(`\n--- Progress [${processed}/${englishQuestions.length}] ---`);
        console.log(`Classified: ${classified} | Errors: ${errors} | Rate: ${rate.toFixed(1)}/sec | ETA: ${eta}min\n`);
      }

      // Rate limiting delay
      await new Promise(resolve => setTimeout(resolve, 150));
    }

    const totalTime = (Date.now() - startTime) / 1000;

    console.log('\n=== ENGLISH DOMAIN CLASSIFICATION COMPLETE ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Successfully classified: ${classified}`);
    console.log(`Errors: ${errors}`);
    console.log(`Time: ${Math.round(totalTime)}s | Rate: ${(processed / totalTime).toFixed(1)}/sec`);
    console.log(`Success rate: ${Math.round((classified / processed) * 100)}%`);

    // Show final domain distribution
    console.log('\n📊 FINAL ENGLISH DOMAIN DISTRIBUTION');
    console.log('=====================================');
    Object.entries(domainCounts)
      .sort(([,a], [,b]) => b - a)
      .forEach(([domain, count]) => {
        const percentage = Math.round((count / englishQuestions.length) * 100);
        console.log(`${domain}: ${count} questions (${percentage}%)`);
      });

    // Verify completion
    const remainingUnclassified = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM items 
      WHERE section = 'english' 
      AND (subskill IS NULL OR subskill = '' OR subskill NOT IN (
        'Reading Comprehension',
        'Vocabulary in Context', 
        'Writing Conventions',
        'Expression of Ideas'
      ))
    `);

    console.log(`\n🎯 REMAINING UNCLASSIFIED: ${remainingUnclassified.rows[0].count} questions`);
    
    if (remainingUnclassified.rows[0].count === 0) {
      console.log('✅ All English questions now classified into 4 main SAT domains!');
    } else {
      console.log('Some questions may need manual review or re-processing.');
    }

    console.log('\n🎯 ENGLISH DOMAIN DEFINITIONS');
    console.log('==============================');
    console.log('Reading Comprehension: Understanding passages, main ideas, inferences');
    console.log('Vocabulary in Context: Word meanings, context clues, connotation');
    console.log('Writing Conventions: Grammar, punctuation, sentence structure');
    console.log('Expression of Ideas: Organization, transitions, clarity, evidence');

  } catch (error) {
    console.error('Error classifying English domains:', error);
  }
}

classifyEnglishDomains().catch(console.error);