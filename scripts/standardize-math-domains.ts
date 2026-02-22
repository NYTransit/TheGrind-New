#!/usr/bin/env tsx

/**
 * Standardize Math Domain Names to 16 Canonical Domains
 */

async function standardizeMathDomains() {
  console.log('=== STANDARDIZING MATH DOMAIN NAMES ===\n');
  
  try {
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

    // Domain mapping from existing variations to canonical names
    const DOMAIN_MAPPING: Record<string, string> = {
      // Linear Equations variations
      'Linear Equations': 'Linear equations',
      'linear equations': 'Linear equations',
      'Linear equations': 'Linear equations',
      
      // Linear Inequalities variations  
      'Inequalities': 'Linear inequalities',
      'inequalities': 'Linear inequalities',
      'Linear Inequalities': 'Linear inequalities',
      
      // Systems variations
      'Systems of Equations': 'Systems of linear equations',
      'systems of equations': 'Systems of linear equations',
      'Advanced Systems': 'Systems of linear equations',
      'System of Equations': 'Systems of linear equations',
      
      // Linear Functions
      'Linear Functions': 'Linear functions',
      'linear functions': 'Linear functions',
      
      // Ratios and Proportions
      'Ratios and Proportions': 'Ratios, rates, and proportions',
      'ratios and proportions': 'Ratios, rates, and proportions',
      'Ratios': 'Ratios, rates, and proportions',
      'Proportions': 'Ratios, rates, and proportions',
      
      // Percentages
      'Percent and Units': 'Percentages',
      'percent': 'Percentages',
      'Percentage': 'Percentages',
      'percentages': 'Percentages',
      
      // Data Analysis/Interpretation
      'Data Interpretation': 'Interpreting data in tables and graphs',
      'data interpretation': 'Interpreting data in tables and graphs',
      'Data Analysis': 'Interpreting data in tables and graphs',
      'data analysis': 'Interpreting data in tables and graphs',
      'data_analysis': 'Interpreting data in tables and graphs',
      'Charts and Graphs': 'Interpreting data in tables and graphs',
      
      // Statistics
      'statistics': 'Statistics',
      'Statistical Analysis': 'Statistics',
      'Statistical Reasoning': 'Statistics',
      'Advanced Statistics': 'Statistics',
      
      // Probability
      'probability': 'Probability',
      'Advanced probability': 'Probability',
      'Probability and statistics': 'Probability',
      
      // Quadratics
      'Quadratics': 'Quadratic equations',
      'quadratics': 'Quadratic equations',
      'Quadratic': 'Quadratic equations',
      'Quadratic Functions': 'Quadratic equations',
      
      // Higher-order equations
      'Polynomials and Functions': 'Higher-order equations',
      'polynomials': 'Higher-order equations',
      'Polynomial operations': 'Higher-order equations',
      'Polynomial division': 'Higher-order equations',
      'Polynomial factoring': 'Higher-order equations',
      'Finding polynomial roots': 'Higher-order equations',
      'Polynomial graphing and zeros': 'Higher-order equations',
      
      // Exponents and Radicals
      'Exponents and Radicals': 'Exponents and radicals',
      'exponents': 'Exponents and radicals',
      'radicals': 'Exponents and radicals',
      'Laws of exponents': 'Exponents and radicals',
      'Radical simplification': 'Exponents and radicals',
      'Rational exponents': 'Exponents and radicals',
      'Exponential Operations': 'Exponents and radicals',
      
      // Functions
      'functions': 'Functions',
      'Function': 'Functions',
      'Domain and range': 'Functions',
      'Function transformations': 'Functions',
      'Function composition': 'Functions',
      'Composite functions': 'Functions',
      'Inverse functions': 'Functions',
      'Rational functions': 'Functions',
      'Domain and range of functions': 'Functions',
      'Function notation and evaluation': 'Functions',
      'Logarithmic functions': 'Functions',
      'Exponential functions': 'Functions',
      'Logarithmic functions and properties': 'Functions',
      
      // Geometry
      'geometry': 'Geometry',
      'Geometry': 'Geometry',
      'coordinate_geometry': 'Geometry',
      'Coordinate geometry': 'Geometry',
      'geometry concept': 'Geometry',
      'Area calculations': 'Geometry',
      'Area/perimeter': 'Geometry',
      'Volume': 'Geometry',
      'Surface area': 'Geometry',
      'Volume formulas': 'Geometry',
      'Triangle properties': 'Geometry',
      'Circle properties': 'Geometry',
      'Circle equations': 'Geometry',
      'Circle theorems': 'Geometry',
      'Conic sections': 'Geometry',
      
      // Trigonometry
      'trigonometry': 'Trigonometry',
      'Trigonometry': 'Trigonometry',
      'Trigonometric Functions': 'Trigonometry',
      'Trigonometric ratios': 'Trigonometry',
      'Trig ratios': 'Trigonometry',
      'Unit circle': 'Trigonometry',
      'Identities': 'Trigonometry',
      'Trigonometric identities': 'Trigonometry',
      'Law of sines/cosines': 'Trigonometry',
      
      // Complex Numbers
      'Complex Numbers': 'Complex numbers',
      'complex numbers': 'Complex numbers',
      'complex_numbers': 'Complex numbers',
      'Complex Operations': 'Complex numbers',
      'Complex arithmetic': 'Complex numbers',
      'Adding and subtracting complex numbers': 'Complex numbers',
      'Multiplying complex numbers': 'Complex numbers',
      'Complex conjugates': 'Complex numbers',
      'Complex conjugates and division': 'Complex numbers',
      'Complex plane graphing': 'Complex numbers',
      'Polar form of complex numbers': 'Complex numbers',
      'Polar form': 'Complex numbers',
      'Powers and roots of complex numbers': 'Complex numbers',
      'Complex number modulus and argument': 'Complex numbers',
      'Real and imaginary parts': 'Complex numbers',
      'Solving equations with complex solutions': 'Complex numbers',
      "De Moivre's theorem": 'Complex numbers',
      'Advanced Complex Operations': 'Complex numbers'
    };

    // Get current unique domain names for analysis
    const currentDomains = await db.execute(sql`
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

    console.log('📊 CURRENT DOMAIN ANALYSIS');
    console.log('===========================');
    console.log(`Total unique domains: ${currentDomains.rows.length}`);
    console.log(`Questions with domains: ${currentDomains.rows.reduce((sum: number, row: any) => sum + row.question_count, 0)}`);

    // Track mappings and unmapped domains
    let mapped = 0;
    let unmapped: string[] = [];
    let mappingActions: Array<{from: string, to: string, count: number}> = [];

    console.log('\n🔄 DOMAIN MAPPING ANALYSIS');
    console.log('============================');

    currentDomains.rows.forEach((row: any) => {
      if (DOMAIN_MAPPING[row.subskill]) {
        mapped++;
        mappingActions.push({
          from: row.subskill,
          to: DOMAIN_MAPPING[row.subskill],
          count: row.question_count
        });
        if (row.subskill !== DOMAIN_MAPPING[row.subskill]) {
          console.log(`✅ "${row.subskill}" → "${DOMAIN_MAPPING[row.subskill]}" (${row.question_count} questions)`);
        }
      } else {
        unmapped.push(row.subskill);
        console.log(`❓ "${row.subskill}" (${row.question_count} questions) - NEEDS CLASSIFICATION`);
      }
    });

    console.log(`\n📈 MAPPING STATISTICS`);
    console.log(`Mappable domains: ${mapped}/${currentDomains.rows.length}`);
    console.log(`Unmapped domains: ${unmapped.length}`);

    // Apply the mappings
    console.log('\n🚀 APPLYING STANDARDIZATION');
    console.log('=============================');

    let totalUpdated = 0;

    for (const action of mappingActions) {
      if (action.from !== action.to) {
        const result = await db.update(items)
          .set({ subskill: action.to })
          .where(and(
            eq(items.section, 'math'),
            eq(items.subskill, action.from)
          ));
        
        totalUpdated += action.count;
        console.log(`✅ Updated ${action.count} questions: "${action.from}" → "${action.to}"`);
      }
    }

    // Final verification
    const finalDomains = await db.execute(sql`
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

    console.log('\n✅ STANDARDIZATION COMPLETE');
    console.log('============================');
    console.log(`Total questions updated: ${totalUpdated}`);
    console.log(`Final unique domains: ${finalDomains.rows.length}`);

    console.log('\n📋 FINAL DOMAIN DISTRIBUTION');
    console.log('==============================');
    finalDomains.rows.forEach((row: any) => {
      const isCanonical = CANONICAL_DOMAINS.includes(row.subskill);
      console.log(`${isCanonical ? '✅' : '❓'} ${row.subskill}: ${row.question_count} questions`);
    });

    if (unmapped.length > 0) {
      console.log('\n⚠️ UNMAPPED DOMAINS REQUIRING MANUAL CLASSIFICATION');
      console.log('====================================================');
      unmapped.forEach(domain => {
        console.log(`• "${domain}"`);
      });
      console.log('\nThese domains need to be manually assigned to one of the 16 canonical domains.');
    }

  } catch (error) {
    console.error('Error standardizing math domains:', error);
  }
}

standardizeMathDomains().catch(console.error);