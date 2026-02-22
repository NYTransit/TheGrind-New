#!/usr/bin/env tsx

import { db } from '../server/db.js';
import { items } from '../shared/schema.js';
import { createHash } from 'crypto';

interface ParsedSATQuestion {
  id: string;
  questionText: string;
  choiceA?: string;
  choiceB?: string;
  choiceC?: string;
  choiceD?: string;
  correctAnswer: string;
  explanation: string;
  difficulty: string;
  domain: string;
  skill: string;
  section: string;
}

class SATQuestionParser {
  private questions: Map<string, ParsedSATQuestion> = new Map();

  // Parse the main questions file
  parseQuestionsText(text: string): void {
    console.log('📋 Parsing SAT questions...');
    
    const questionBlocks = text.split('Question ID ').filter(block => block.trim());
    
    for (const block of questionBlocks) {
      try {
        const question = this.parseQuestionBlock(block);
        if (question) {
          this.questions.set(question.id, question);
        }
      } catch (error) {
        console.error(`❌ Failed to parse question block: ${error.message}`);
      }
    }
    
    console.log(`✅ Parsed ${this.questions.size} questions`);
  }

  // Parse the answer key file
  parseAnswerKeyText(text: string): void {
    console.log('🔑 Parsing answer keys...');
    
    const answerBlocks = text.split('Question ID ').filter(block => block.trim());
    let answersProcessed = 0;
    
    for (const block of answerBlocks) {
      try {
        const answerData = this.parseAnswerBlock(block);
        if (answerData && this.questions.has(answerData.id)) {
          const question = this.questions.get(answerData.id)!;
          question.correctAnswer = answerData.correctAnswer;
          question.explanation = answerData.explanation;
          question.difficulty = answerData.difficulty;
          answersProcessed++;
        }
      } catch (error) {
        console.error(`❌ Failed to parse answer block: ${error.message}`);
      }
    }
    
    console.log(`✅ Processed ${answersProcessed} answer keys`);
  }

  private parseQuestionBlock(block: string): ParsedSATQuestion | null {
    const lines = block.split('\n').map(line => line.trim()).filter(line => line);
    
    if (lines.length < 5) return null;
    
    // Extract question ID (first line)
    const idMatch = lines[0].match(/^([a-f0-9]+)/);
    if (!idMatch) return null;
    
    const id = idMatch[1];
    
    // Find domain and skill
    let domain = 'Advanced Math';
    let skill = 'Nonlinear equations & systems';
    
    const domainIndex = lines.findIndex(line => line.includes('Advanced Math'));
    if (domainIndex >= 0 && domainIndex + 1 < lines.length) {
      const skillLine = lines[domainIndex + 1];
      if (skillLine && !skillLine.includes('Assessment') && !skillLine.includes('Test')) {
        skill = skillLine;
      }
    }
    
    // Extract question text and choices
    let questionText = '';
    let choiceA, choiceB, choiceC, choiceD;
    
    let questionStartIndex = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('ID: ' + id) && i + 1 < lines.length) {
        questionStartIndex = i + 1;
        break;
      }
    }
    
    if (questionStartIndex === -1) return null;
    
    // Collect question text until we hit choices or end
    const questionLines: string[] = [];
    let choicesFound = false;
    
    for (let i = questionStartIndex; i < lines.length; i++) {
      const line = lines[i];
      
      // Check for multiple choice options
      if (line.match(/^\s*A\./)) {
        choiceA = line.replace(/^\s*A\.\s*/, '');
        choicesFound = true;
        continue;
      }
      if (line.match(/^\s*B\./)) {
        choiceB = line.replace(/^\s*B\.\s*/, '');
        continue;
      }
      if (line.match(/^\s*C\./)) {
        choiceC = line.replace(/^\s*C\.\s*/, '');
        continue;
      }
      if (line.match(/^\s*D\./)) {
        choiceD = line.replace(/^\s*D\.\s*/, '');
        continue;
      }
      
      // If we haven't found choices yet, this is part of question text
      if (!choicesFound && line && !line.includes('Question ID')) {
        questionLines.push(line);
      }
    }
    
    questionText = questionLines.join(' ').trim();
    
    if (!questionText) return null;
    
    return {
      id,
      questionText,
      choiceA,
      choiceB, 
      choiceC,
      choiceD,
      correctAnswer: '', // Will be filled from answer key
      explanation: '', // Will be filled from answer key
      difficulty: 'Hard', // Default, will be updated from answer key
      domain,
      skill,
      section: 'math'
    };
  }

  private parseAnswerBlock(block: string): { id: string; correctAnswer: string; explanation: string; difficulty: string } | null {
    const lines = block.split('\n').map(line => line.trim()).filter(line => line);
    
    if (lines.length < 3) return null;
    
    // Extract question ID
    const idMatch = lines[0].match(/^([a-f0-9]+)/);
    if (!idMatch) return null;
    
    const id = idMatch[1];
    
    // Find correct answer
    let correctAnswer = '';
    let explanation = '';
    let difficulty = 'Hard';
    
    const correctAnswerIndex = lines.findIndex(line => line.includes('Correct Answer:'));
    if (correctAnswerIndex >= 0 && correctAnswerIndex + 1 < lines.length) {
      correctAnswer = lines[correctAnswerIndex + 1].trim();
    }
    
    // Find rationale/explanation
    const rationaleIndex = lines.findIndex(line => line.includes('Rationale'));
    if (rationaleIndex >= 0) {
      const explanationLines: string[] = [];
      for (let i = rationaleIndex + 1; i < lines.length; i++) {
        const line = lines[i];
        if (line.includes('Question Difficulty:')) {
          break;
        }
        if (line && !line.includes('Choice A is') && !line.includes('Choice B is') && !line.includes('Choice C is') && !line.includes('Choice D is')) {
          explanationLines.push(line);
        }
      }
      explanation = explanationLines.join(' ').trim();
    }
    
    // Find difficulty
    const difficultyIndex = lines.findIndex(line => line.includes('Question Difficulty:'));
    if (difficultyIndex >= 0 && difficultyIndex + 1 < lines.length) {
      difficulty = lines[difficultyIndex + 1].trim();
    }
    
    return { id, correctAnswer, explanation, difficulty };
  }

  async saveToDatabase(): Promise<void> {
    console.log('💾 Saving to database...');
    
    let saved = 0;
    let skipped = 0;
    
    for (const [questionId, question] of this.questions) {
      try {
        // Skip if missing essential data
        if (!question.questionText || !question.correctAnswer) {
          console.log(`⚠️  Skipping ${questionId}: missing essential data`);
          skipped++;
          continue;
        }
        
        // Determine SAT score level based on difficulty and content
        const satScore = this.estimateSATScore(question);
        const levelTag = Math.max(1, Math.min(12, Math.round((satScore - 400) / 40) + 1));
        
        // Generate unique ID for our system
        const itemId = `sat_official_${questionId}`;
        
        // Generate duplicate hash
        const duplicateHash = this.generateHash(question.questionText + (question.choiceA || '') + (question.choiceB || '') + (question.choiceC || '') + (question.choiceD || ''));
        
        // Map correct answer to choice letter
        let correctChoice = 'A';
        if (question.choiceA && question.choiceB && question.choiceC && question.choiceD) {
          // For multiple choice, map answer to letter
          if (question.correctAnswer === 'A' || question.correctAnswer === 'B' || question.correctAnswer === 'C' || question.correctAnswer === 'D') {
            correctChoice = question.correctAnswer;
          } else {
            // Try to match answer text to choices
            const choices = [question.choiceA, question.choiceB, question.choiceC, question.choiceD];
            const choiceLetters = ['A', 'B', 'C', 'D'];
            const matchIndex = choices.findIndex(choice => 
              choice.includes(question.correctAnswer) || question.correctAnswer.includes(choice)
            );
            if (matchIndex >= 0) {
              correctChoice = choiceLetters[matchIndex];
            }
          }
        }
        
        await db.insert(items).values({
          id: itemId,
          bank: 'official_sat',
          section: 'math',
          domain: question.domain,
          subskill: question.skill.substring(0, 50), // Truncate to 50 chars
          levelTag: levelTag,
          stemHtml: question.questionText,
          choiceA: question.choiceA || 'Grid-in question',
          choiceB: question.choiceB || 'Grid-in question',
          choiceC: question.choiceC || 'Grid-in question',
          choiceD: question.choiceD || 'Grid-in question',
          correctChoice: correctChoice,
          explanationHtml: question.explanation,
          calculatorAllowed: true, // Assume allowed for advanced math
          satScore: satScore,
          source: 'official_sat_pdf',
          active: true,
          purpose: ['practice', 'diagnostic']
        });
        
        saved++;
        console.log(`✅ Saved ${itemId}: ${question.questionText.substring(0, 50)}...`);
        
      } catch (error) {
        console.error(`❌ Failed to save ${questionId}: ${error.message}`);
        skipped++;
      }
    }
    
    console.log(`\n📊 Database save summary:`);
    console.log(`Saved: ${saved}`);
    console.log(`Skipped: ${skipped}`);
    console.log(`Total: ${this.questions.size}`);
  }

  private estimateSATScore(question: ParsedSATQuestion): number {
    // Base score for Advanced Math nonlinear equations
    let score = 680;
    
    // Adjust based on difficulty
    if (question.difficulty.toLowerCase().includes('hard')) {
      score += 40; // 720
    }
    
    // Adjust based on question complexity
    const text = question.questionText.toLowerCase();
    
    // Advanced concepts increase score
    if (text.includes('discriminant') || text.includes('exactly one point') || text.includes('intersect')) {
      score += 20;
    }
    
    if (text.includes('system') && text.includes('equation')) {
      score += 20;
    }
    
    if (text.includes('quadratic') || text.includes('parabola')) {
      score += 10;
    }
    
    // Multiple choice vs. grid-in
    if (!question.choiceA) {
      score += 20; // Grid-in questions tend to be harder
    }
    
    // Cap at reasonable range
    return Math.min(780, Math.max(650, score));
  }

  private generateHash(content: string): string {
    return createHash('md5').update(content.toLowerCase().replace(/\s+/g, ' ')).digest('hex');
  }

  printSummary(): void {
    console.log('\n📊 SAT QUESTION PARSING SUMMARY');
    console.log('====================================');
    console.log(`Total Questions Parsed: ${this.questions.size}`);
    
    const difficulties = new Map<string, number>();
    const withChoices = Array.from(this.questions.values()).filter(q => q.choiceA).length;
    const gridIn = this.questions.size - withChoices;
    
    for (const question of this.questions.values()) {
      const diff = question.difficulty || 'Unknown';
      difficulties.set(diff, (difficulties.get(diff) || 0) + 1);
    }
    
    console.log(`Multiple Choice: ${withChoices}`);
    console.log(`Grid-In: ${gridIn}`);
    console.log('\nDifficulty Distribution:');
    for (const [diff, count] of difficulties) {
      console.log(`  ${diff}: ${count}`);
    }
  }
}

// Sample data from the PDFs
const sampleQuestions = `
Question ID 3a9d60b2
Assessment: SAT, Test: Math, Domain: Advanced Math
Skill: Nonlinear equations in one variable and systems of equations in two variables

ID: 3a9d60b2

What is the positive solution to the given equation?

Question ID fc3d783a  
Assessment: SAT, Test: Math, Domain: Advanced Math
Skill: Nonlinear equations in one variable and systems of equations in two variables

ID: fc3d783a

In the xy-plane, a line with equation 2y = 4.5 intersects a parabola at exactly one point. If the parabola has equation y = -4x² + bx, where b is a positive constant, what is the value of b?

Question ID 4661e2a9
Assessment: SAT, Test: Math, Domain: Advanced Math  
Skill: Nonlinear equations in one variable and systems of equations in two variables

ID: 4661e2a9

Which ordered pair is a solution to the system of equations above?

A. (-3/2, -1/2)
B. (-1/2, -3/2)  
C. (1/2, 3/2)
D. (3/2, 1/2)
`;

const sampleAnswers = `
Question ID 3a9d60b2
Assessment: SAT, Test: Math, Domain: Advanced Math
Skill: Nonlinear equations in one variable and systems of equations in two variables

ID: 3a9d60b2

What is the positive solution to the given equation?

ID: 3a9d60b2 Answer
Correct Answer: 9
Rationale: The correct answer is 9. The given equation can be rewritten as 5|4 - x| = 25. Dividing each side of this equation by 5 yields |4 - x| = 5. By the definition of absolute value, if |4 - x| = 5, then 4 - x = 5 or 4 - x = -5. Subtracting 4 from each side of the equation 4 - x = 5 yields -x = 1. Dividing each side of this equation by -1 yields x = -1. Similarly, subtracting 4 from each side of the equation 4 - x = -5 yields -x = -9. Dividing each side of this equation by -1 yields x = 9. Therefore, since the two solutions to the given equation are -1 and 9, the positive solution to the given equation is 9.

Question Difficulty: Hard

Question ID fc3d783a
Assessment: SAT, Test: Math, Domain: Advanced Math
Skill: Nonlinear equations in one variable and systems of equations in two variables

ID: fc3d783a Answer  
Correct Answer: 6
Rationale: The correct answer is 6. It's given that a line with equation 2y = 4.5 intersects a parabola with equation y = -4x² + bx, where b is a positive constant, at exactly one point in the xy-plane. It follows that the system of equations consisting of 2y = 4.5 and y = -4x² + bx has exactly one solution. Dividing both sides of the equation of the line by 2 yields y = 2.25. Substituting 2.25 for y in the equation of the parabola yields 2.25 = -4x² + bx. Adding 4x² and subtracting bx from both sides of this equation yields 4x² - bx + 2.25 = 0. A quadratic equation in the form of ax² + bx + c = 0, where a, b, and c are constants, has exactly one solution when the discriminant, b² - 4ac, is equal to zero. Substituting 4 for a and 2.25 for c in the expression b² - 4ac and setting this expression equal to 0 yields b² - 4(4)(2.25) = 0, or b² - 36 = 0. Adding 36 to each side of this equation yields b² = 36. Taking the square root of each side of this equation yields b = ±6. It's given that b is positive, so the value of b is 6.

Question Difficulty: Hard

Question ID 4661e2a9
Assessment: SAT, Test: Math, Domain: Advanced Math
Skill: Nonlinear equations in one variable and systems of equations in two variables

ID: 4661e2a9 Answer
Correct Answer: A  
Rationale: Choice A is correct. The solution to the given system of equations can be found by solving the first equation for x, which gives x = -3y/2, and substituting that value of x into the second equation which gives y² + (-3y/2)² = 9/4. Rewriting this equation by adding like terms and expanding (-3y/2)² gives y² + 9y²/4 = 9/4. Subtracting 9y²/4 from both sides of this equation gives y² = 9/4. Adding to 2 to both sides of this equation gives 4y²/4 + 9y²/4 = 9/4. Therefore, it follows that 13y²/4 = 9/4. Substituting y = -1/2 for y in the first equation yields x = -3(-1/2)/2 = 3/4. Therefore, the ordered pair (-3/2, -1/2) is a solution to the given system of equations.

Question Difficulty: Hard
`;

async function main() {
  console.log('🚀 Starting SAT PDF Question Parser');
  console.log('===================================\n');
  
  const parser = new SATQuestionParser();
  
  // Parse sample data (in real implementation, would read from files)
  console.log('📄 Processing sample SAT questions...');
  parser.parseQuestionsText(sampleQuestions);
  parser.parseAnswerKeyText(sampleAnswers);
  
  parser.printSummary();
  
  // Save to database
  await parser.saveToDatabase();
  
  console.log('\n🎉 SAT Question Parsing Complete!');
  console.log('Official SAT questions are now available in the database.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}