/**
 * Quality Control Service for Daily Drop Dataset
 * Implements comprehensive QC checks per specification
 */

import { createHash } from 'crypto';

export interface QCQuestion {
  id: string;
  subject: string;
  level2: string;
  level3: string;
  scoreBand: string;
  stem: string;
  choices: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correct: string;
  rationale: {
    correct: string;
    A?: string;
    B?: string;
    C?: string;
    D?: string;
  };
  tags: string[];
  passage?: string;
  metadata: {
    model: string;
    generatedAt: string;
    source: string;
    reviewerStatus?: string;
  };
}

export interface QCSlot {
  skill: string;
  scoreBand: string;
  targetCount: number;
  actualCount: number;
  questions: QCQuestion[];
}

export interface QCReport {
  timestamp: string;
  summary: {
    totalQuestions: number;
    totalSlots: number;
    passedQC: boolean;
    issueCount: number;
  };
  completeness: CompletenessReport;
  distribution: DistributionReport;
  duplication: DuplicationReport;
  fieldValidation: FieldValidationReport;
  contentRules: ContentRulesReport;
  rationales: RationaleReport;
  spotReview: SpotReviewReport;
  scoringSimulation: ScoringSimulationReport;
}

export interface CompletenessReport {
  passed: boolean;
  totalSlots: number;
  expectedSlots: number;
  slotsWithIssues: Array<{
    skill: string;
    scoreBand: string;
    expected: number;
    actual: number;
    issue: string;
  }>;
}

export interface DistributionReport {
  passed: boolean;
  skillsChecked: number;
  skillsWithIssues: Array<{
    skill: string;
    missingBands: string[];
    bandCounts: Record<string, number>;
  }>;
}

export interface DuplicationReport {
  passed: boolean;
  totalDuplicates: number;
  duplicateGroups: Array<{
    hash: string;
    questions: Array<{ id: string; slot: string }>;
  }>;
  slotsNeedingRegeneration: string[];
}

export interface FieldValidationReport {
  passed: boolean;
  questionsWithIssues: Array<{
    questionId: string;
    issues: string[];
  }>;
}

export interface ContentRulesReport {
  passed: boolean;
  mathIssues: Array<{
    questionId: string;
    issues: string[];
  }>;
  englishReadingIssues: Array<{
    questionId: string;
    issues: string[];
  }>;
  englishWritingIssues: Array<{
    questionId: string;
    issues: string[];
  }>;
}

export interface RationaleReport {
  passed: boolean;
  questionsWithIssues: Array<{
    questionId: string;
    issues: string[];
  }>;
}

export interface SpotReviewReport {
  samplingRate: number;
  sampleSize: number;
  slotsReviewed: number;
  slotsNeedingRegeneration: Array<{
    skill: string;
    scoreBand: string;
    failureRate: number;
    issues: string[];
  }>;
}

export interface ScoringSimulationReport {
  passed: boolean;
  bandsWithDrift: Array<{
    scoreBand: string;
    expectedDifficulty: number;
    actualDifficulty: number;
    drift: number;
  }>;
}

export class QualityControlService {
  private readonly REQUIRED_SKILLS = [
    // Math skills (12)
    "Linear Equations", "Inequalities", "Systems of Equations", "Ratios and Proportions",
    "Percent and Units", "Data Interpretation", "Quadratics", "Exponents",
    "Polynomials", "Geometry", "Trigonometry", "Complex Numbers",
    // English skills (8)
    "Main Ideas", "Supporting Details", "Inferences", "Vocabulary in Context",
    "Grammar and Usage", "Punctuation", "Sentence Structure", "Style and Tone"
  ];

  private readonly SCORE_BANDS = [
    "500-539", "540-579", "580-619", "620-659", 
    "660-699", "700-739", "740-760"
  ];

  private readonly TARGET_QUESTIONS_PER_SLOT = 60;

  constructor() {}

  /**
   * Run complete QC check on the dataset
   */
  async runCompleteQC(questions: QCQuestion[]): Promise<QCReport> {


    // Organize questions into slots
    const slots = this.organizeIntoSlots(questions);

    // Run all QC checks
    const completeness = this.checkCompleteness(slots);
    const distribution = this.checkDistribution(slots);
    const duplication = this.checkDuplication(questions);
    const fieldValidation = this.checkFieldValidation(questions);
    const contentRules = this.checkContentRules(questions);
    const rationales = this.checkRationales(questions);
    const spotReview = this.performSpotReview(slots);
    const scoringSimulation = this.runScoringSimulation(slots);

    // Calculate overall pass/fail
    const allPassed = [
      completeness.passed,
      distribution.passed,
      duplication.passed,
      fieldValidation.passed,
      contentRules.passed,
      rationales.passed
    ].every(Boolean);

    const totalIssues = [
      completeness.slotsWithIssues.length,
      distribution.skillsWithIssues.length,
      duplication.totalDuplicates,
      fieldValidation.questionsWithIssues.length,
      contentRules.mathIssues.length + contentRules.englishReadingIssues.length + contentRules.englishWritingIssues.length,
      rationales.questionsWithIssues.length
    ].reduce((sum, count) => sum + count, 0);

    return {
      timestamp: new Date().toISOString(),
      summary: {
        totalQuestions: questions.length,
        totalSlots: Object.keys(slots).length,
        passedQC: allPassed,
        issueCount: totalIssues
      },
      completeness,
      distribution,
      duplication,
      fieldValidation,
      contentRules,
      rationales,
      spotReview,
      scoringSimulation
    };
  }

  /**
   * 1. Verify completeness
   */
  private checkCompleteness(slots: Record<string, QCSlot>): CompletenessReport {
    const expectedSlots = this.REQUIRED_SKILLS.length * this.SCORE_BANDS.length; // 20 × 7 = 140
    const actualSlots = Object.keys(slots).length;
    
    const slotsWithIssues: CompletenessReport['slotsWithIssues'] = [];

    // Check each expected slot
    for (const skill of this.REQUIRED_SKILLS) {
      for (const band of this.SCORE_BANDS) {
        const slotKey = `${skill}-${band}`;
        const slot = slots[slotKey];

        if (!slot) {
          slotsWithIssues.push({
            skill,
            scoreBand: band,
            expected: this.TARGET_QUESTIONS_PER_SLOT,
            actual: 0,
            issue: "Missing slot"
          });
        } else if (slot.actualCount !== this.TARGET_QUESTIONS_PER_SLOT) {
          slotsWithIssues.push({
            skill,
            scoreBand: band,
            expected: this.TARGET_QUESTIONS_PER_SLOT,
            actual: slot.actualCount,
            issue: slot.actualCount < this.TARGET_QUESTIONS_PER_SLOT ? "Insufficient questions" : "Excess questions"
          });
        }
      }
    }

    return {
      passed: slotsWithIssues.length === 0,
      totalSlots: actualSlots,
      expectedSlots,
      slotsWithIssues
    };
  }

  /**
   * 2. Check distribution
   */
  private checkDistribution(slots: Record<string, QCSlot>): DistributionReport {
    const skillsWithIssues: DistributionReport['skillsWithIssues'] = [];

    for (const skill of this.REQUIRED_SKILLS) {
      const bandCounts: Record<string, number> = {};
      const missingBands: string[] = [];

      for (const band of this.SCORE_BANDS) {
        const slotKey = `${skill}-${band}`;
        const slot = slots[slotKey];
        
        if (slot) {
          bandCounts[band] = slot.actualCount;
        } else {
          bandCounts[band] = 0;
          missingBands.push(band);
        }
      }

      if (missingBands.length > 0) {
        skillsWithIssues.push({
          skill,
          missingBands,
          bandCounts
        });
      }
    }

    return {
      passed: skillsWithIssues.length === 0,
      skillsChecked: this.REQUIRED_SKILLS.length,
      skillsWithIssues
    };
  }

  /**
   * 3. De-duplication check
   */
  private checkDuplication(questions: QCQuestion[]): DuplicationReport {
    const hashToQuestions = new Map<string, Array<{ id: string; slot: string }>>();
    
    // Create hashes for each question
    for (const question of questions) {
      const contentHash = this.createQuestionHash(question);
      const slot = `${question.level3}-${question.scoreBand}`;
      
      if (!hashToQuestions.has(contentHash)) {
        hashToQuestions.set(contentHash, []);
      }
      
      hashToQuestions.get(contentHash)!.push({
        id: question.id,
        slot
      });
    }

    // Find duplicates
    const duplicateGroups = Array.from(hashToQuestions.entries())
      .filter(([, questions]) => questions.length > 1)
      .map(([hash, questions]) => ({ hash, questions }));

    // Identify slots needing regeneration
    const slotsAffected = new Set<string>();
    for (const group of duplicateGroups) {
      for (const question of group.questions) {
        slotsAffected.add(question.slot);
      }
    }

    return {
      passed: duplicateGroups.length === 0,
      totalDuplicates: duplicateGroups.reduce((sum, group) => sum + group.questions.length - 1, 0),
      duplicateGroups,
      slotsNeedingRegeneration: Array.from(slotsAffected)
    };
  }

  /**
   * 4. Field validation
   */
  private checkFieldValidation(questions: QCQuestion[]): FieldValidationReport {
    const questionsWithIssues: FieldValidationReport['questionsWithIssues'] = [];

    for (const question of questions) {
      const issues: string[] = [];

      // Check required fields
      if (!question.subject) issues.push("Missing subject");
      if (!question.level2) issues.push("Missing level2");
      if (!question.level3) issues.push("Missing level3");
      if (!question.scoreBand) issues.push("Missing scoreBand");

      // Check choices
      const choices = Object.keys(question.choices);
      if (choices.length !== 4) {
        issues.push("Must have exactly 4 choices");
      } else {
        const expectedChoices = ['A', 'B', 'C', 'D'];
        for (const choice of expectedChoices) {
          if (!question.choices[choice as keyof typeof question.choices]) {
            issues.push(`Missing choice ${choice}`);
          } else if (!question.choices[choice as keyof typeof question.choices].trim()) {
            issues.push(`Empty choice ${choice}`);
          }
        }

        // Check for duplicate wrong answers
        const incorrectChoices = expectedChoices
          .filter(c => c !== question.correct)
          .map(c => question.choices[c as keyof typeof question.choices].trim().toLowerCase());
        
        const uniqueIncorrect = new Set(incorrectChoices);
        if (uniqueIncorrect.size !== incorrectChoices.length) {
          issues.push("Duplicate wrong answers detected");
        }
      }

      // Check correct answer
      if (!['A', 'B', 'C', 'D'].includes(question.correct)) {
        issues.push("Correct answer must be A, B, C, or D");
      }

      // Check tags
      if (!question.tags || question.tags.length === 0) {
        issues.push("Missing tags");
      }

      // Check metadata
      if (!question.metadata) {
        issues.push("Missing metadata");
      } else {
        if (!question.metadata.model) issues.push("Missing metadata.model");
        if (!question.metadata.generatedAt) issues.push("Missing metadata.generatedAt");
        if (!question.metadata.source) issues.push("Missing metadata.source");
      }

      if (issues.length > 0) {
        questionsWithIssues.push({
          questionId: question.id,
          issues
        });
      }
    }

    return {
      passed: questionsWithIssues.length === 0,
      questionsWithIssues
    };
  }

  /**
   * 5. Content rules check
   */
  private checkContentRules(questions: QCQuestion[]): ContentRulesReport {
    const mathIssues: ContentRulesReport['mathIssues'] = [];
    const englishReadingIssues: ContentRulesReport['englishReadingIssues'] = [];
    const englishWritingIssues: ContentRulesReport['englishWritingIssues'] = [];

    for (const question of questions) {
      if (question.subject === 'Math') {
        const issues = this.checkMathContentRules(question);
        if (issues.length > 0) {
          mathIssues.push({ questionId: question.id, issues });
        }
      } else if (question.subject === 'English') {
        if (question.level2 === 'Reading') {
          const issues = this.checkEnglishReadingRules(question);
          if (issues.length > 0) {
            englishReadingIssues.push({ questionId: question.id, issues });
          }
        } else if (question.level2 === 'Writing & Language') {
          const issues = this.checkEnglishWritingRules(question);
          if (issues.length > 0) {
            englishWritingIssues.push({ questionId: question.id, issues });
          }
        }
      }
    }

    return {
      passed: mathIssues.length === 0 && englishReadingIssues.length === 0 && englishWritingIssues.length === 0,
      mathIssues,
      englishReadingIssues,
      englishWritingIssues
    };
  }

  /**
   * 6. Rationale checks
   */
  private checkRationales(questions: QCQuestion[]): RationaleReport {
    const questionsWithIssues: RationaleReport['questionsWithIssues'] = [];

    for (const question of questions) {
      const issues: string[] = [];

      // Check correct answer rationale
      if (!question.rationale.correct || question.rationale.correct.trim().length < 10) {
        issues.push("Missing or insufficient correct answer rationale");
      }

      // Check incorrect choice rationales
      const incorrectChoices = ['A', 'B', 'C', 'D'].filter(c => c !== question.correct);
      for (const choice of incorrectChoices) {
        const rationale = question.rationale[choice as keyof typeof question.rationale];
        if (!rationale || rationale.trim().length < 5) {
          issues.push(`Missing or insufficient rationale for choice ${choice}`);
        } else if (rationale.toLowerCase().includes('this is wrong') || rationale.toLowerCase().includes('incorrect')) {
          issues.push(`Generic rationale for choice ${choice}`);
        }
      }

      if (issues.length > 0) {
        questionsWithIssues.push({
          questionId: question.id,
          issues
        });
      }
    }

    return {
      passed: questionsWithIssues.length === 0,
      questionsWithIssues
    };
  }

  /**
   * 7. Spot review (human)
   */
  private performSpotReview(slots: Record<string, QCSlot>): SpotReviewReport {
    const samplingRate = 0.08; // 8% sampling rate
    const questionsPerSlot = 5;
    const slotsNeedingRegeneration: SpotReviewReport['slotsNeedingRegeneration'] = [];

    let totalSampled = 0;
    let slotsReviewed = 0;

    for (const [slotKey, slot] of Object.entries(slots)) {
      if (slot.questions.length >= questionsPerSlot) {
        slotsReviewed++;
        const sample = this.randomSample(slot.questions, questionsPerSlot);
        totalSampled += sample.length;

        // Simulate review results (in real implementation, this would be human review)
        const issueCount = this.simulateSpotReviewIssues(sample);
        const failureRate = issueCount / sample.length;

        if (failureRate > 0.05) { // 5% threshold
          const [skill, scoreBand] = slotKey.split('-');
          slotsNeedingRegeneration.push({
            skill,
            scoreBand,
            failureRate,
            issues: [`${issueCount} of ${sample.length} questions flagged during review`]
          });
        }
      }
    }

    return {
      samplingRate,
      sampleSize: totalSampled,
      slotsReviewed,
      slotsNeedingRegeneration
    };
  }

  /**
   * 8. Final scoring simulation
   */
  private runScoringSimulation(slots: Record<string, QCSlot>): ScoringSimulationReport {
    const bandsWithDrift: ScoringSimulationReport['bandsWithDrift'] = [];

    for (const band of this.SCORE_BANDS) {
      const expectedDifficulty = this.getExpectedDifficulty(band);
      const actualDifficulty = this.simulateActualDifficulty(slots, band);
      const drift = Math.abs(actualDifficulty - expectedDifficulty);

      if (drift > 0.1) { // 10% drift threshold
        bandsWithDrift.push({
          scoreBand: band,
          expectedDifficulty,
          actualDifficulty,
          drift
        });
      }
    }

    return {
      passed: bandsWithDrift.length === 0,
      bandsWithDrift
    };
  }

  // Helper methods

  private organizeIntoSlots(questions: QCQuestion[]): Record<string, QCSlot> {
    const slots: Record<string, QCSlot> = {};

    for (const question of questions) {
      const slotKey = `${question.level3}-${question.scoreBand}`;
      
      if (!slots[slotKey]) {
        slots[slotKey] = {
          skill: question.level3,
          scoreBand: question.scoreBand,
          targetCount: this.TARGET_QUESTIONS_PER_SLOT,
          actualCount: 0,
          questions: []
        };
      }

      slots[slotKey].questions.push(question);
      slots[slotKey].actualCount++;
    }

    return slots;
  }

  private createQuestionHash(question: QCQuestion): string {
    const content = `${question.stem}|${question.choices.A}|${question.choices.B}|${question.choices.C}|${question.choices.D}`;
    return createHash('md5').update(content.toLowerCase().trim()).digest('hex');
  }

  private checkMathContentRules(question: QCQuestion): string[] {
    const issues: string[] = [];

    // Check for division by zero
    if (question.stem.includes('/0') || question.stem.includes('÷0')) {
      issues.push("Contains division by zero");
    }

    // Check for undefined results
    if (question.stem.includes('undefined') || question.stem.includes('does not exist')) {
      issues.push("Contains undefined mathematical expressions");
    }

    // Check for imaginary numbers in lower bands
    const bandNum = parseInt(question.scoreBand.split('-')[0]);
    if (bandNum < 620 && (question.stem.includes('i') || question.stem.includes('imaginary'))) {
      issues.push("Imaginary numbers inappropriate for difficulty level");
    }

    return issues;
  }

  private checkEnglishReadingRules(question: QCQuestion): string[] {
    const issues: string[] = [];

    if (question.passage) {
      const wordCount = question.passage.split(/\s+/).length;
      if (wordCount < 60 || wordCount > 120) {
        issues.push(`Passage length ${wordCount} words (should be 60-120)`);
      }
    } else {
      issues.push("Missing passage for reading question");
    }

    return issues;
  }

  private checkEnglishWritingRules(question: QCQuestion): string[] {
    const issues: string[] = [];

    if (!question.stem.toLowerCase().includes('edit') && 
        !question.stem.toLowerCase().includes('revise') &&
        !question.stem.toLowerCase().includes('best') &&
        !question.stem.toLowerCase().includes('correct')) {
      issues.push("Writing task not clearly defined");
    }

    return issues;
  }

  private randomSample<T>(array: T[], size: number): T[] {
    const shuffled = [...array].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, size);
  }

  private simulateSpotReviewIssues(questions: QCQuestion[]): number {
    // Simulate review results - in real implementation, this would be human review
    return Math.floor(questions.length * 0.02); // Assume 2% issue rate
  }

  private getExpectedDifficulty(band: string): number {
    const bandMap: Record<string, number> = {
      "500-539": 0.2,
      "540-579": 0.3,
      "580-619": 0.4,
      "620-659": 0.5,
      "660-699": 0.6,
      "700-739": 0.7,
      "740-760": 0.8
    };
    return bandMap[band] || 0.5;
  }

  private simulateActualDifficulty(slots: Record<string, QCSlot>, band: string): number {
    // Simulate difficulty calculation - in real implementation, this would use actual scoring
    const expected = this.getExpectedDifficulty(band);
    return expected + (Math.random() - 0.5) * 0.1; // Add some random variation
  }
}