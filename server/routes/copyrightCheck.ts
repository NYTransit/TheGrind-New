/**
 * Copyright Check API Routes
 */

import { Router } from 'express';
import { CopyrightCheckerService, QuestionContent } from '../services/copyrightChecker';
import { z } from 'zod';

const router = Router();
const copyrightChecker = new CopyrightCheckerService();

// Validation schemas
const questionSchema = z.object({
  id: z.string(),
  stem: z.string(),
  choices: z.array(z.string()).length(4),
  correct: z.string(),
  rationale: z.string(),
  passage: z.string().optional()
});

const batchCheckSchema = z.object({
  questions: z.array(questionSchema),
  sources: z.array(questionSchema).optional()
});

/**
 * Check a single question for copyright violations
 */
router.post('/check-question', async (req, res) => {
  try {
    const question = questionSchema.parse(req.body);
    
    const result = await copyrightChecker.checkQuestion(question);
    
    res.json({
      success: true,
      result
    });
  } catch (error) {
    console.error('Error checking question:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check question for copyright violations'
    });
  }
});

/**
 * Batch check multiple questions
 */
router.post('/batch-check', async (req, res) => {
  try {
    const { questions, sources } = batchCheckSchema.parse(req.body);
    
    // Load source corpus if provided
    if (sources && sources.length > 0) {
      await copyrightChecker.loadSourceCorpus(sources);
    }
    
    const results = await copyrightChecker.batchCheckQuestions(questions);
    
    // Summarize results
    const summary = {
      total: results.length,
      passed: results.filter(r => r.status === 'pass').length,
      quarantined: results.filter(r => r.status === 'quarantine').length,
      removed: results.filter(r => r.status === 'removed').length
    };
    
    res.json({
      success: true,
      summary,
      results
    });
  } catch (error) {
    console.error('Error in batch check:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to perform batch copyright check'
    });
  }
});

/**
 * Load source corpus from file
 */
router.post('/load-sources', async (req, res) => {
  try {
    const { sources } = z.object({
      sources: z.array(questionSchema)
    }).parse(req.body);
    
    await copyrightChecker.loadSourceCorpus(sources);
    
    res.json({
      success: true,
      message: `Loaded ${sources.length} source items into corpus`
    });
  } catch (error) {
    console.error('Error loading sources:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to load source corpus'
    });
  }
});

/**
 * Get copyright check statistics
 */
router.get('/stats', async (req, res) => {
  try {
    // This would typically query a database for historical check results
    // For now, return placeholder stats
    const stats = {
      totalChecked: 0,
      passRate: 0,
      quarantineRate: 0,
      removalRate: 0,
      lastCheck: new Date().toISOString()
    };
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error getting stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get copyright check statistics'
    });
  }
});

export { router as copyrightCheckRouter };