#!/usr/bin/env tsx

import OpenAI from 'openai';
import { createHash } from 'crypto';
import { db } from '../server/db.js';
import { items } from '../shared/schema.js';
import { eq, and } from 'drizzle-orm';

const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

interface GeneratedItem {
  satScore: number;
  mathDomain: string;
  mathSubdomain: string;
  questionText: string;
  choiceA: string;
  choiceB: string;
  choiceC: string;
  choiceD: string;
  correctOption: string;
  correctAnswerText: string;
  distractorA?: string;
  distractorB?: string;
  distractorC?: string;
  explanationCorrect: string;
  explanationA?: string;
  explanationB?: string;
  explanationC?: string;
  misconceptionA?: string;
  misconceptionB?: string;
  misconceptionC?: string;
  calculatorAllowed: boolean;
  source: string;
  validator: string;
  validationConfidence: number;
  reviewedByHuman: boolean;
  duplicateHash: string;
}

interface BatchResult {
  generated: number;
  accepted: number;
  moved: number;
  discarded: number;
  answerBalance: Record<string, number>;
}

class AdvancedMathGenerator {
  private readonly TARGET_BANDS = [780, 760, 740, 720]; // Start with highest
  private readonly DOMAINS = [
    'Algebra & Advanced Math',
    'Functions', 
    'Problem Solving & Data Analysis',
    'Geometry & Trig'
  ];
  
  private readonly SUBDOMAINS = {
    'Algebra & Advanced Math': ['quadratics', 'systems', 'rational expressions', 'radicals', 'absolute value', 'inequalities', 'parameterized expressions'],
    'Functions': ['composition', 'inverses', 'transformations', 'exponentials', 'logarithms', 'piecewise', 'domain/range/asymptotics'],
    'Problem Solving & Data Analysis': ['rates and ratios', 'weighted averages', 'percent growth/decay', 'probability', 'expected value', 'combinatorics', 'modeling from tables or graphs', 'regression interpretation'],
    'Geometry & Trig': ['similarity', 'right-triangle trig', 'circles and chords', 'coordinate geometry', 'area and volume', 'laws of sines/cosines', 'curve-line intersections']
  };

  private readonly BATCH_SIZE = 25;
  private batchLogs: Array<{batch: string, result: BatchResult}> = [];

  async generateAllQuestions(): Promise<void> {
    console.log('🚀 Starting Advanced SAT Math Generation (720-780)');
    console.log('Target: 400 questions (100 per band, 25 per domain)');
    console.log('=====================================\n');

    for (const band of this.TARGET_BANDS) {
      console.log(`🎯 Processing Band: ${band}`);
      
      for (const domain of this.DOMAINS) {
        const batchName = `gen_${band}_${domain.replace(/\s+/g, '_')}_batch_1`;
        console.log(`\n📦 Batch: ${batchName}`);
        
        try {
          const result = await this.generateBatch(band, domain, batchName);
          this.batchLogs.push({ batch: batchName, result });
          console.log(`✅ Batch complete: ${result.accepted}/${result.generated} accepted`);
          
          // Small delay between batches to avoid rate limits
          await new Promise(resolve => setTimeout(resolve, 2000));
        } catch (error) {
          console.error(`❌ Batch failed: ${error.message}`);
        }
      }
      
      console.log(`\n🏁 Band ${band} complete\n`);
    }

    this.printSummary();
  }

  private async generateBatch(band: number, domain: string, batchName: string): Promise<BatchResult> {
    const result: BatchResult = {
      generated: 0,
      accepted: 0, 
      moved: 0,
      discarded: 0,
      answerBalance: { A: 0, B: 0, C: 0, D: 0 }
    };

    // Step 1: Generate questions
    console.log('  🎲 Generating questions...');
    const generatedItems = await this.generateQuestions(band, domain);
    result.generated = generatedItems.length;
    console.log(`  📝 Generated: ${result.generated} questions`);

    // Step 2: Parse and validate structure
    console.log('  🔍 Parsing and validating...');
    const validItems = this.parseAndValidate(generatedItems);
    console.log(`  ✅ Valid structure: ${validItems.length}/${result.generated}`);

    // Step 3: Balance answer distribution
    console.log('  ⚖️  Balancing answer distribution...');
    const balancedItems = this.balanceAnswers(validItems);
    
    // Step 4: Classify difficulty
    console.log('  🎯 Classifying difficulty...');
    const classifiedItems = await this.classifyItems(balancedItems, band);
    
    // Step 5: Save to database
    console.log('  💾 Saving to database...');
    for (const item of classifiedItems.accepted) {
      await this.saveToDatabase(item);
      result.accepted++;
      result.answerBalance[item.correctOption]++;
    }
    
    result.moved = classifiedItems.moved.length;
    result.discarded = classifiedItems.discarded.length;

    return result;
  }

  private async generateQuestions(band: number, domain: string): Promise<GeneratedItem[]> {
    const subdomains = this.SUBDOMAINS[domain];
    const difficultyGuide = this.getDifficultyGuide(band);
    
    const prompt = `Generate exactly 25 SAT Math questions at the ${band} score level in the domain "${domain}".

DIFFICULTY REQUIREMENTS for ${band}:
${difficultyGuide}

SUBDOMAIN DISTRIBUTION:
Rotate through these subdomains evenly: ${subdomains.join(', ')}

STRUCTURE REQUIREMENTS:
- Each question must have exactly 4 answer choices (A, B, C, D)
- One correct answer, three carefully crafted distractors
- Distractors should represent common misconceptions
- Include detailed explanations for all choices
- Questions should be original but follow SAT style

RESPONSE FORMAT:
Return a JSON object with a "questions" array containing exactly 25 objects, each with these exact fields:

{
  "questions": [
{
  "satScore": ${band},
  "mathDomain": "${domain}",
  "mathSubdomain": "[one from the subdomain list]",
  "questionText": "[complete question text]",
  "choiceA": "[option A text]",
  "choiceB": "[option B text]", 
  "choiceC": "[option C text]",
  "choiceD": "[option D text]",
  "correctOption": "[A, B, C, or D]",
  "correctAnswerText": "[the actual correct answer]",
  "explanationCorrect": "[why this answer is correct]",
  "explanationA": "[explain choice A - why correct if A, why wrong if not A]",
  "explanationB": "[explain choice B - why correct if B, why wrong if not B]", 
  "explanationC": "[explain choice C - why correct if C, why wrong if not C]",
  "explanationD": "[explain choice D - why correct if D, why wrong if not D]",
  "misconceptionA": "[if A is wrong, what misconception leads to this]",
  "misconceptionB": "[if B is wrong, what misconception leads to this]",
  "misconceptionC": "[if C is wrong, what misconception leads to this]",
  "calculatorAllowed": true/false
}
  ]
}

Make questions challenging but fair for ${band} level students. Focus on multi-step reasoning, careful setup, and realistic distractors.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      response_format: { type: 'json_object' }
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error('No response content');
    
    try {
      console.log('    📋 Response preview:', content.substring(0, 200) + '...');
      const parsed = JSON.parse(content);
      console.log('    🔍 Parsed keys:', Object.keys(parsed));
      
      let questions = [];
      if (Array.isArray(parsed)) {
        questions = parsed;
      } else if (parsed.questions && Array.isArray(parsed.questions)) {
        questions = parsed.questions;
      } else if (parsed.items && Array.isArray(parsed.items)) {
        questions = parsed.items;
      } else {
        console.log('    ⚠️  Unexpected response structure:', Object.keys(parsed));
        return [];
      }
      
      console.log(`    ✅ Found ${questions.length} questions in response`);
      
      return questions.map(q => ({
        ...q,
        source: 'ai_gen_v1',
        validator: 'openai_gpt4o', 
        validationConfidence: 0.85,
        reviewedByHuman: false,
        duplicateHash: this.generateHash(q.questionText + q.choiceA + q.choiceB + q.choiceC + q.choiceD)
      }));
    } catch (error) {
      console.error('    ❌ JSON parsing failed:', error);
      console.error('    📄 Raw content:', content);
      return [];
    }
  }

  private getDifficultyGuide(band: number): string {
    const guides = {
      720: '2–3 steps, discriminant checks, chained percent changes, right-triangle trig',
      740: '3 steps, rational restrictions, log/exponential manipulation, circle theorems', 
      760: 'absolute value or radical systems, function composition chains, conditional probability',
      780: '4+ steps, quadratic inequality constraints, asymptotic behavior, dependent probability, advanced solids'
    };
    return guides[band] || guides[720];
  }

  private parseAndValidate(items: GeneratedItem[]): GeneratedItem[] {
    return items.filter(item => {
      const required = [
        'questionText', 'choiceA', 'choiceB', 'choiceC', 'choiceD',
        'correctOption', 'explanationCorrect', 'mathSubdomain'
      ];
      
      const hasRequired = required.every(field => item[field] && item[field].toString().trim().length > 0);
      const validCorrectOption = ['A', 'B', 'C', 'D'].includes(item.correctOption);
      
      return hasRequired && validCorrectOption;
    });
  }

  private balanceAnswers(items: GeneratedItem[]): GeneratedItem[] {
    // Implement 6-6-6-7 pattern for 25 questions
    const targetCounts = { A: 6, B: 6, C: 6, D: 7 };
    const currentCounts = { A: 0, B: 0, C: 0, D: 0 };
    
    const result = [...items];
    
    // First pass: count current distribution
    result.forEach(item => {
      currentCounts[item.correctOption]++;
    });
    
    // Second pass: rebalance if needed
    const letters = ['A', 'B', 'C', 'D'];
    let itemIndex = 0;
    
    for (const letter of letters) {
      while (currentCounts[letter] > targetCounts[letter] && itemIndex < result.length) {
        const item = result[itemIndex];
        if (item.correctOption === letter) {
          // Find a letter that needs more
          const needsMore = letters.find(l => currentCounts[l] < targetCounts[l]);
          if (needsMore) {
            item.correctOption = needsMore;
            currentCounts[letter]--;
            currentCounts[needsMore]++;
          }
        }
        itemIndex++;
      }
    }
    
    return result;
  }

  private async classifyItems(items: GeneratedItem[], targetBand: number): Promise<{
    accepted: GeneratedItem[];
    moved: GeneratedItem[];
    discarded: GeneratedItem[];
  }> {
    const accepted: GeneratedItem[] = [];
    const moved: GeneratedItem[] = [];
    const discarded: GeneratedItem[] = [];

    console.log(`    🎯 Classifying ${items.length} items for target band ${targetBand}`);

    for (const [index, item] of items.entries()) {
      try {
        console.log(`    📋 Classifying item ${index + 1}/${items.length}`);
        const classification = await this.classifyDifficulty(item);
        const classifiedBand = parseInt(classification);
        
        console.log(`    🎯 Item ${index + 1}: Generated=${targetBand}, Classified=${classifiedBand}`);
        
        if (classifiedBand === targetBand) {
          accepted.push({ ...item, validationConfidence: 0.9 });
          console.log(`    ✅ Item ${index + 1}: ACCEPTED (matches target)`);
        } else if (classifiedBand >= 720) {
          // Accept any 720+ level question since we need advanced questions
          accepted.push({ ...item, satScore: classifiedBand, validationConfidence: 0.8 });
          console.log(`    ↗️ Item ${index + 1}: ACCEPTED with adjusted score ${classifiedBand} (originally ${targetBand})`);
        } else {
          discarded.push(item);
          console.log(`    ❌ Item ${index + 1}: DISCARDED (${classifiedBand} below 720 threshold)`);
        }
      } catch (error) {
        console.error(`    ❌ Classification failed for item ${index + 1}: ${error.message}`);
        discarded.push(item);
      }
    }

    console.log(`    📊 Classification results: ${accepted.length} accepted, ${moved.length} moved, ${discarded.length} discarded`);
    return { accepted, moved, discarded };
  }

  private async classifyDifficulty(item: GeneratedItem): Promise<string> {
    const prompt = `Classify this SAT Math question into exactly one difficulty band: 720, 740, 760, or 780.

Question: ${item.questionText}
Choices: A) ${item.choiceA} B) ${item.choiceB} C) ${item.choiceC} D) ${item.choiceD}

Consider:
- 720: 2–3 steps, standard techniques
- 740: 3 steps, more complex reasoning
- 760: Multi-concept integration, advanced techniques  
- 780: 4+ steps, sophisticated mathematical reasoning

Respond with only the number: 720, 740, 760, or 780`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.0,
      max_tokens: 10
    });

    const classification = response.choices[0].message.content?.trim();
    if (!classification || !['720', '740', '760', '780'].includes(classification)) {
      throw new Error(`Invalid classification: ${classification}`);
    }
    
    return classification;
  }

  private async saveToDatabase(item: GeneratedItem): Promise<void> {
    // Generate unique identifier
    const itemId = `math_adv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Map SAT score to level tag (approximate)
    const levelTag = Math.max(1, Math.min(12, Math.round((item.satScore - 400) / 40) + 1));
    
    await db.insert(items).values({
      id: itemId,
      bank: 'advanced', // Required field
      section: 'math',
      domain: item.mathDomain,
      subskill: item.mathSubdomain,
      levelTag: levelTag,
      stemHtml: item.questionText,
      choiceA: item.choiceA,
      choiceB: item.choiceB,
      choiceC: item.choiceC,
      choiceD: item.choiceD,
      correctChoice: item.correctOption,
      explanationHtml: item.explanationCorrect,
      calculatorAllowed: item.calculatorAllowed,
      satScore: item.satScore,
      source: item.source,
      active: true,
      purpose: ['practice', 'diagnostic']
    });
  }

  private generateHash(content: string): string {
    return createHash('md5').update(content.toLowerCase().replace(/\s+/g, ' ')).digest('hex');
  }

  private printSummary(): void {
    console.log('\n📊 GENERATION SUMMARY');
    console.log('=======================================');
    
    let totalGenerated = 0;
    let totalAccepted = 0;
    let totalMoved = 0;
    let totalDiscarded = 0;
    
    this.batchLogs.forEach(log => {
      totalGenerated += log.result.generated;
      totalAccepted += log.result.accepted;
      totalMoved += log.result.moved;
      totalDiscarded += log.result.discarded;
    });
    
    console.log(`Total Generated: ${totalGenerated}`);
    console.log(`Total Accepted: ${totalAccepted}`);
    console.log(`Total Moved: ${totalMoved}`);
    console.log(`Total Discarded: ${totalDiscarded}`);
    console.log(`Success Rate: ${((totalAccepted / totalGenerated) * 100).toFixed(1)}%`);
    
    console.log('\n🎯 FINAL DATABASE UPDATE');
    console.log('New advanced questions added to items table');
    console.log('Ready for integration with diagnostic and practice systems');
  }
}

// Main execution
async function main() {
  if (!process.env.OPENAI_API_KEY) {
    console.error('❌ OPENAI_API_KEY not found in environment');
    process.exit(1);
  }

  const generator = new AdvancedMathGenerator();
  await generator.generateAllQuestions();
  console.log('\n🎉 Advanced Math Generation Complete!');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}