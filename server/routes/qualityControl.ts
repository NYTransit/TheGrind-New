/**
 * Quality Control API Routes
 */

import { Router } from 'express';
import { QualityControlService, QCQuestion } from '../services/qualityControl';
import { z } from 'zod';
// Remove auth requirement for now - add back when auth is needed
// import { isAuthenticated } from '../replitAuth';

const router = Router();
const qcService = new QualityControlService();

// Import alignment validator
import { questionValidator as alignmentValidator } from "../utils/questionValidation";

// Validation schemas
const qcQuestionSchema = z.object({
  id: z.string(),
  subject: z.string(),
  level2: z.string(),
  level3: z.string(),
  scoreBand: z.string(),
  stem: z.string(),
  choices: z.object({
    A: z.string(),
    B: z.string(),
    C: z.string(),
    D: z.string()
  }),
  correct: z.enum(['A', 'B', 'C', 'D']),
  rationale: z.object({
    correct: z.string(),
    A: z.string().optional(),
    B: z.string().optional(),
    C: z.string().optional(),
    D: z.string().optional()
  }),
  tags: z.array(z.string()),
  passage: z.string().optional(),
  metadata: z.object({
    model: z.string(),
    generatedAt: z.string(),
    source: z.string(),
    reviewerStatus: z.string().optional()
  })
});

const qcBatchSchema = z.object({
  questions: z.array(qcQuestionSchema)
});

/**
 * Run complete QC check on dataset
 */
router.post('/run-complete-qc', async (req, res) => {
  try {
    const { questions } = qcBatchSchema.parse(req.body);
    
    console.log(`🔍 Running complete QC on ${questions.length} questions...`);
    
    const report = await qcService.runCompleteQC(questions);
    
    res.json({
      success: true,
      report
    });
  } catch (error) {
    console.error('Error running QC check:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to run quality control check'
    });
  }
});

/**
 * Check completeness only
 */
router.post('/check-completeness', async (req, res) => {
  try {
    const { questions } = qcBatchSchema.parse(req.body);
    
    const report = await qcService.runCompleteQC(questions);
    
    res.json({
      success: true,
      check: 'completeness',
      result: report.completeness
    });
  } catch (error) {
    console.error('Error checking completeness:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check completeness'
    });
  }
});

/**
 * Check for duplicates only
 */
router.post('/check-duplicates', async (req, res) => {
  try {
    const { questions } = qcBatchSchema.parse(req.body);
    
    const report = await qcService.runCompleteQC(questions);
    
    res.json({
      success: true,
      check: 'duplication',
      result: report.duplication
    });
  } catch (error) {
    console.error('Error checking duplicates:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check for duplicates'
    });
  }
});

/**
 * Validate fields only
 */
router.post('/validate-fields', async (req, res) => {
  try {
    const { questions } = qcBatchSchema.parse(req.body);
    
    const report = await qcService.runCompleteQC(questions);
    
    res.json({
      success: true,
      check: 'field-validation',
      result: report.fieldValidation
    });
  } catch (error) {
    console.error('Error validating fields:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate fields'
    });
  }
});

/**
 * Check content rules only
 */
router.post('/check-content-rules', async (req, res) => {
  try {
    const { questions } = qcBatchSchema.parse(req.body);
    
    const report = await qcService.runCompleteQC(questions);
    
    res.json({
      success: true,
      check: 'content-rules',
      result: report.contentRules
    });
  } catch (error) {
    console.error('Error checking content rules:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check content rules'
    });
  }
});

/**
 * Check rationales only
 */
router.post('/check-rationales', async (req, res) => {
  try {
    const { questions } = qcBatchSchema.parse(req.body);
    
    const report = await qcService.runCompleteQC(questions);
    
    res.json({
      success: true,
      check: 'rationales',
      result: report.rationales
    });
  } catch (error) {
    console.error('Error checking rationales:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check rationales'
    });
  }
});

/**
 * Get QC statistics
 */
router.get('/stats', async (req, res) => {
  try {
    // This would typically query a database for historical QC results
    const stats = {
      totalQCRuns: 0,
      lastQCRun: null,
      avgPassRate: 0,
      commonIssues: [
        { issue: 'Missing rationales', frequency: 0 },
        { issue: 'Duplicate answers', frequency: 0 },
        { issue: 'Field validation errors', frequency: 0 }
      ]
    };
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error getting QC stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get QC statistics'
    });
  }
});

/**
 * Content Alignment Validation - Check if passage, question, and answers are aligned
 */
router.post('/check-alignment', async (req, res) => {
  try {
    const { questions } = qcBatchSchema.parse(req.body);
    
    console.log(`🔍 Running content alignment validation on ${questions.length} questions...`);
    
    // Transform questions to our validation format
    const validationQuestions = questions.map(q => ({
      passage: q.passage || '',
      questionStem: q.stem,
      choiceA: q.choices.A,
      choiceB: q.choices.B,
      choiceC: q.choices.C,
      choiceD: q.choices.D
    }));
    
    const results = await alignmentValidator.validateQuestions(validationQuestions);
    
    // Add question IDs back to results
    const enhancedResults = results.results.map((result, index) => ({
      ...result,
      questionId: questions[index].id,
      originalQuestion: questions[index]
    }));
    
    res.json({
      success: true,
      check: 'content-alignment',
      summary: {
        totalQuestions: results.totalQuestions,
        validQuestions: results.validQuestions,
        flaggedQuestions: results.flaggedQuestions,
        passRate: `${((results.validQuestions / results.totalQuestions) * 100).toFixed(1)}%`
      },
      results: enhancedResults
    });
    
  } catch (error) {
    console.error('Error checking content alignment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check content alignment'
    });
  }
});

/**
 * Single Question Alignment Check
 */
router.post('/validate-single', async (req, res) => {
  try {
    const questionData = z.object({
      passage: z.string().optional(),
      questionStem: z.string(),
      choiceA: z.string(),
      choiceB: z.string(),
      choiceC: z.string(),
      choiceD: z.string()
    }).parse(req.body);
    
    const result = await alignmentValidator.validateQuestion(questionData);
    
    res.json({
      success: true,
      result
    });
    
  } catch (error) {
    console.error('Error validating single question:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate question'
    });
  }
});

export { router as qualityControlRouter };