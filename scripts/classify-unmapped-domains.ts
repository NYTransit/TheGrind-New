#!/usr/bin/env tsx

/**
 * Classify unmapped math domains using GPT-4o-mini
 * Assign each to one of the 16 canonical domains
 */

import OpenAI from 'openai';

async function classifyUnmappedDomains() {
  console.log('=== CLASSIFYING UNMAPPED DOMAINS ===\n');
  
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const { db } = await import('../server/db.js');
  const { items } = await import('../shared/schema.js');
  const { eq, and, sql } = await import('drizzle-orm');

  // 16 Canonical Math Domains
  const CANONICAL_DOMAINS = [
    'Linear equations',
    'Linear inequalities', 
    'Systems of linear equations',
    'Linear functions',
    'Ratios, rates, and proportions',
    'Percentages',
    'Interpreting data in tables and graphs',
    'Statistics',
    'Probability',
    'Quadratic equations',
    'Higher-order equations',
    'Exponents and radicals',
    'Functions',
    'Geometry',
    'Trigonometry',
    'Complex numbers'
  ];

  // Get unmapped domains
  const unmappedDomains = [
    'Applications', 'Problem solving', 'Analysis', 'Advanced Algebra', 'Problem Solving',
    'matrices', 'Concepts', 'sequences', 'Algebraic Expressions', 'Advanced Mathematics',
    'number_theory', 'Conceptual understanding', 'Multi-step problems', 'Matrix operations',
    'Sequences and series', 'Logarithms', 'Vectors', 'logarithms', 'Calculations',
    'Data analysis', 'Statistics', 'Completing square', 'Discriminant', 'Vertex form',
    'Quadratic formula', 'problem_solving', 'Advanced Expressions', 'Exponential equations',
    'Factoring', 'Complex numbers', 'Algebra', 'Graphs', 'Probability',
    'Polynomial operations and simplification', 'Parametric equations', 
    'Problem Solving and Data Analysis', 'Factoring polynomial expressions',
    'Polynomial long division', 'Rational functions and asymptotes',
    'Additional Topics in Math', 'Mathematical modeling', 'Vector operations',
    'Advanced Concepts', 'Geometry and Trigonometry', 'Advanced Exponentials',
    'Complex applications'
  ];

  console.log(`Processing ${unmappedDomains.length} unmapped domains...\n`);

  const classifications: Array<{domain: string, canonical: string, reasoning: string}> = [];

  // Process domains in batches
  for (let i = 0; i < unmappedDomains.length; i += 5) {
    const batch = unmappedDomains.slice(i, i + 5);
    
    const promises = batch.map(async (domain) => {
      try {
        const prompt = `You are a SAT math curriculum expert. Assign this math domain to one of the 16 canonical SAT math domains.

Domain to classify: "${domain}"

16 Canonical Domains:
1. Linear equations
2. Linear inequalities
3. Systems of linear equations
4. Linear functions
5. Ratios, rates, and proportions
6. Percentages
7. Interpreting data in tables and graphs
8. Statistics
9. Probability
10. Quadratic equations
11. Higher-order equations
12. Exponents and radicals
13. Functions
14. Geometry
15. Trigonometry
16. Complex numbers

Guidelines:
- Matrices/Linear Algebra → "Systems of linear equations"
- Sequences/Series → "Higher-order equations"
- Logarithms → "Functions"
- Number Theory → "Higher-order equations"
- Vectors → "Geometry"
- General problem solving → assign to most relevant math area

Respond in JSON: {"canonical_domain": "exact_name_from_list", "reasoning": "brief explanation"}`;

        const response = await openai.chat.completions.create({
          model: "gpt-3.5-turbo", // Using separate model to avoid rate limits
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
          temperature: 0.1,
          max_tokens: 150
        });

        const result = JSON.parse(response.choices[0].message.content!);
        
        if (CANONICAL_DOMAINS.includes(result.canonical_domain)) {
          return {
            domain,
            canonical: result.canonical_domain,
            reasoning: result.reasoning
          };
        } else {
          console.log(`⚠️ Invalid classification for "${domain}": ${result.canonical_domain}`);
          return null;
        }
        
      } catch (error) {
        console.log(`❌ Error classifying "${domain}": ${error.message}`);
        return null;
      }
    });

    const results = await Promise.all(promises);
    
    results.forEach(result => {
      if (result) {
        classifications.push(result);
        console.log(`✅ "${result.domain}" → "${result.canonical}" (${result.reasoning})`);
      }
    });

    // Small delay between batches
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  console.log(`\n📊 CLASSIFICATION RESULTS`);
  console.log(`Successfully classified: ${classifications.length}/${unmappedDomains.length} domains\n`);

  // Group by canonical domain
  const groupedResults: Record<string, string[]> = {};
  classifications.forEach(c => {
    if (!groupedResults[c.canonical]) {
      groupedResults[c.canonical] = [];
    }
    groupedResults[c.canonical].push(c.domain);
  });

  console.log('📋 CLASSIFICATION SUMMARY');
  console.log('==========================');
  Object.entries(groupedResults).forEach(([canonical, domains]) => {
    console.log(`\n${canonical}:`);
    domains.forEach(domain => console.log(`  • ${domain}`));
  });

  // Apply the classifications to database
  console.log('\n🚀 APPLYING CLASSIFICATIONS');
  console.log('============================');

  let totalUpdated = 0;

  for (const classification of classifications) {
    try {
      // Get question count for this domain
      const domainQuestions = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM items 
        WHERE section = 'math' AND subskill = ${classification.domain}
      `);
      
      const questionCount = domainQuestions.rows[0]?.count || 0;
      
      if (questionCount > 0) {
        // Update the domain
        await db.update(items)
          .set({ subskill: classification.canonical })
          .where(and(
            eq(items.section, 'math'),
            eq(items.subskill, classification.domain)
          ));
        
        totalUpdated += questionCount;
        console.log(`✅ Updated ${questionCount} questions: "${classification.domain}" → "${classification.canonical}"`);
      }
      
    } catch (error) {
      console.log(`❌ Error updating "${classification.domain}": ${error.message}`);
    }
  }

  // Final verification
  const finalCheck = await db.execute(sql`
    SELECT 
      subskill,
      COUNT(*) as question_count
    FROM items 
    WHERE section = 'math' 
    AND subskill IS NOT NULL 
    AND subskill != ''
    GROUP BY subskill
    ORDER BY question_count DESC
  `);

  console.log(`\n✅ DOMAIN CLASSIFICATION COMPLETE`);
  console.log(`====================================`);
  console.log(`Total questions updated: ${totalUpdated}`);
  console.log(`Final unique domains: ${finalCheck.rows.length}`);

  console.log('\n📊 FINAL DOMAIN DISTRIBUTION');
  console.log('==============================');
  finalCheck.rows.forEach((row: any) => {
    const isCanonical = CANONICAL_DOMAINS.includes(row.subskill);
    console.log(`${isCanonical ? '✅' : '❓'} ${row.subskill}: ${row.question_count} questions`);
  });

  const nonCanonical = finalCheck.rows.filter((row: any) => !CANONICAL_DOMAINS.includes(row.subskill));
  if (nonCanonical.length > 0) {
    console.log(`\n⚠️ Remaining non-canonical domains: ${nonCanonical.length}`);
  }

  console.log('\n🎯 Next Step: Classify the 5,369 untagged questions');

} 

classifyUnmappedDomains().catch(console.error);