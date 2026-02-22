/**
 * Copyright Checker Service
 * Audits generated questions against public SAT sources to prevent copying
 */

import { createHash } from 'crypto';
import * as stringSimilarity from 'string-similarity';

export interface QuestionContent {
  id: string;
  stem: string;
  choices: string[];
  correct: string;
  rationale: string;
  passage?: string;
}

export interface CopyrightCheckResult {
  questionId: string;
  status: 'pass' | 'quarantine' | 'removed';
  flags: CopyrightFlag[];
  nearestMatch?: SourceMatch;
  evidence?: string;
}

export interface CopyrightFlag {
  type: 'hard_fail' | 'soft_flag';
  rule: string;
  score: number;
  sourceItem: string;
  details: string;
}

export interface SourceMatch {
  sourceId: string;
  sourceName: string;
  similarity: number;
  matchType: string;
}

export interface SourceItem {
  id: string;
  sourceName: string;
  stem: string;
  choices: string[];
  passage?: string;
  normalized: NormalizedContent;
}

export interface NormalizedContent {
  stemHash: string;
  stemNormalized: string;
  choicesNormalized: string[];
  passageChunks: string[];
  wordShingles: string[];
  nGrams: string[];
}

export class CopyrightCheckerService {
  private sourceCorpus: SourceItem[] = [];
  private publicDomainPatterns: RegExp[] = [];
  private readonly MAX_CORPUS_SIZE = 10000; // Prevent memory bloat
  private readonly CLEANUP_THRESHOLD = 5000; // Clean when this many items
  private lastCleanup = Date.now();

  constructor() {
    this.initializePublicDomainPatterns();
  }

  private initializePublicDomainPatterns() {
    // Public domain text patterns that are allowed
    this.publicDomainPatterns = [
      /shakespeare|hamlet|macbeth|romeo|juliet/i,
      /constitution|declaration.*independence|bill.*rights/i,
      /gettysburg.*address|lincoln/i,
      /public.*domain/i
    ];
  }

  /**
   * Load source corpus from College Board, Khan Academy, etc.
   */
  async loadSourceCorpus(sources: QuestionContent[]): Promise<void> {
    this.sourceCorpus = sources.map(source => ({
      id: source.id,
      sourceName: this.extractSourceName(source.id),
      stem: source.stem,
      choices: source.choices,
      passage: source.passage,
      normalized: this.normalizeContent(source)
    }));
  }

  /**
   * Check a single question for copyright violations
   */
  async checkQuestion(question: QuestionContent): Promise<CopyrightCheckResult> {
    const normalized = this.normalizeContent(question);
    const candidates = this.findSimilarCandidates(normalized, 50);
    
    const flags: CopyrightFlag[] = [];
    let nearestMatch: SourceMatch | undefined;
    let maxSimilarity = 0;

    for (const candidate of candidates) {
      const candidateFlags = this.runAllChecks(normalized, candidate);
      flags.push(...candidateFlags);

      // Track nearest match
      const stemSimilarity = this.cosineSimilarity(
        normalized.stemNormalized, 
        candidate.normalized.stemNormalized
      );
      
      if (stemSimilarity > maxSimilarity) {
        maxSimilarity = stemSimilarity;
        nearestMatch = {
          sourceId: candidate.id,
          sourceName: candidate.sourceName,
          similarity: stemSimilarity,
          matchType: 'stem_cosine'
        };
      }
    }

    // Determine final status
    const status = this.determineStatus(flags);
    
    return {
      questionId: question.id,
      status,
      flags,
      nearestMatch,
      evidence: this.generateEvidence(flags)
    };
  }

  /**
   * Normalize content for comparison
   */
  private normalizeContent(content: QuestionContent): NormalizedContent {
    // Strip HTML, lowercase, normalize punctuation
    const cleanStem = this.cleanText(content.stem);
    const cleanChoices = content.choices.map(c => this.cleanText(c));
    
    // Create text hash
    const stemHash = createHash('md5')
      .update(cleanStem)
      .digest('hex');

    // Create passage chunks (200-300 characters with overlap)
    const passageChunks = content.passage 
      ? this.createOverlappingChunks(this.cleanText(content.passage), 200, 50)
      : [];

    // Create word shingles (3-word sequences)
    const wordShingles = this.createWordShingles(cleanStem, 3);

    // Create n-grams (character-level)
    const nGrams = this.createNGrams(cleanStem, 5);

    return {
      stemHash,
      stemNormalized: cleanStem,
      choicesNormalized: cleanChoices,
      passageChunks,
      wordShingles,
      nGrams
    };
  }

  /**
   * Clean and normalize text
   */
  private cleanText(text: string): string {
    return text
      .toLowerCase()
      .replace(/<[^>]*>/g, '') // Remove HTML
      .replace(/[^\w\s\.\,\!\?\-]/g, ' ') // Normalize punctuation
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  /**
   * Create overlapping text chunks
   */
  private createOverlappingChunks(text: string, chunkSize: number, overlap: number): string[] {
    const chunks: string[] = [];
    for (let i = 0; i < text.length; i += chunkSize - overlap) {
      chunks.push(text.slice(i, i + chunkSize));
    }
    return chunks;
  }

  /**
   * Create word shingles (n-word sequences)
   */
  private createWordShingles(text: string, n: number): string[] {
    const words = text.split(/\s+/);
    const shingles: string[] = [];
    
    for (let i = 0; i <= words.length - n; i++) {
      shingles.push(words.slice(i, i + n).join(' '));
    }
    
    return shingles;
  }

  /**
   * Create character n-grams
   */
  private createNGrams(text: string, n: number): string[] {
    const ngrams: string[] = [];
    for (let i = 0; i <= text.length - n; i++) {
      ngrams.push(text.slice(i, i + n));
    }
    return ngrams;
  }

  /**
   * Find most similar candidates for detailed checking
   * PERFORMANCE OPTIMIZATION: Early exit and similarity threshold
   */
  private findSimilarCandidates(normalized: NormalizedContent, limit: number): SourceItem[] {
    const startTime = Date.now();
    const SIMILARITY_THRESHOLD = 0.1; // Skip very low similarity items
    const similarities: Array<{source: SourceItem, similarity: number}> = [];
    
    // Performance optimization: early exit for very similar items
    for (const source of this.sourceCorpus) {
      const similarity = this.cosineSimilarity(
        normalized.stemNormalized,
        source.normalized.stemNormalized
      );
      
      // Skip items below threshold to reduce sorting overhead
      if (similarity >= SIMILARITY_THRESHOLD) {
        similarities.push({ source, similarity });
        
        // Early exit if we find exact or near-exact match
        if (similarity > 0.95) {
          const duration = Date.now() - startTime;
          if (process.env.NODE_ENV === 'development') {

          }
          return [source];
        }
      }
    }

    const duration = Date.now() - startTime;
    if (duration > 500) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`Slow copyright check: ${duration}ms for ${this.sourceCorpus.length} items`);
      }
    }

    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit)
      .map(item => item.source);
  }

  /**
   * Run all copyright checks on a candidate
   */
  private runAllChecks(normalized: NormalizedContent, candidate: SourceItem): CopyrightFlag[] {
    const flags: CopyrightFlag[] = [];

    // Hard Fail Checks
    flags.push(...this.checkHardFails(normalized, candidate));

    // Soft Flag Checks (only if no hard fails)
    if (!flags.some(f => f.type === 'hard_fail')) {
      flags.push(...this.checkSoftFlags(normalized, candidate));
    }

    return flags;
  }

  /**
   * Hard fail checks - auto-remove
   */
  private checkHardFails(normalized: NormalizedContent, candidate: SourceItem): CopyrightFlag[] {
    const flags: CopyrightFlag[] = [];

    // 1. Exact text hash match
    if (normalized.stemHash === candidate.normalized.stemHash) {
      flags.push({
        type: 'hard_fail',
        rule: 'exact_hash_match',
        score: 1.0,
        sourceItem: candidate.id,
        details: 'Identical text hash'
      });
    }

    // 2. Rolling n-gram match ≥ 0.98
    const ngramSimilarity = this.jaccardSimilarity(
      normalized.nGrams,
      candidate.normalized.nGrams
    );
    if (ngramSimilarity >= 0.98) {
      flags.push({
        type: 'hard_fail',
        rule: 'ngram_match',
        score: ngramSimilarity,
        sourceItem: candidate.id,
        details: `N-gram similarity: ${ngramSimilarity.toFixed(3)}`
      });
    }

    // 3. Cosine similarity on stem ≥ 0.95
    const stemSimilarity = this.cosineSimilarity(
      normalized.stemNormalized,
      candidate.normalized.stemNormalized
    );
    if (stemSimilarity >= 0.95) {
      flags.push({
        type: 'hard_fail',
        rule: 'stem_cosine_high',
        score: stemSimilarity,
        sourceItem: candidate.id,
        details: `Stem cosine similarity: ${stemSimilarity.toFixed(3)}`
      });
    }

    // 4. Passage chunk Rouge-L F1 ≥ 0.85 (if passage exists)
    if (normalized.passageChunks.length > 0 && candidate.normalized.passageChunks.length > 0) {
      const maxRougeScore = this.maxRougeScore(
        normalized.passageChunks,
        candidate.normalized.passageChunks
      );
      if (maxRougeScore >= 0.85 && !this.isPublicDomain(normalized.stemNormalized)) {
        flags.push({
          type: 'hard_fail',
          rule: 'passage_rouge_high',
          score: maxRougeScore,
          sourceItem: candidate.id,
          details: `Passage Rouge-L F1: ${maxRougeScore.toFixed(3)}`
        });
      }
    }

    return flags;
  }

  /**
   * Soft flag checks - only flag if compounded
   */
  private checkSoftFlags(normalized: NormalizedContent, candidate: SourceItem): CopyrightFlag[] {
    const flags: CopyrightFlag[] = [];

    // 1. Stem cosine similarity 0.88-0.94
    const stemSimilarity = this.cosineSimilarity(
      normalized.stemNormalized,
      candidate.normalized.stemNormalized
    );
    if (stemSimilarity >= 0.88 && stemSimilarity < 0.95) {
      flags.push({
        type: 'soft_flag',
        rule: 'stem_cosine_medium',
        score: stemSimilarity,
        sourceItem: candidate.id,
        details: `Stem similarity: ${stemSimilarity.toFixed(3)}`
      });
    }

    // 2. Word-shingle Jaccard similarity
    const shingleSimilarity = this.jaccardSimilarity(
      normalized.wordShingles,
      candidate.normalized.wordShingles
    );
    if (shingleSimilarity >= 0.35) {
      flags.push({
        type: 'soft_flag',
        rule: 'word_shingle_jaccard',
        score: shingleSimilarity,
        sourceItem: candidate.id,
        details: `Word shingle Jaccard: ${shingleSimilarity.toFixed(3)}`
      });
    }

    // 3. Check multiple components (stem, choices, rationale)
    const choicesSimilarity = this.averageCosineSimilarity(
      normalized.choicesNormalized,
      candidate.normalized.choicesNormalized
    );
    
    if (stemSimilarity >= 0.86 && choicesSimilarity >= 0.86) {
      flags.push({
        type: 'soft_flag',
        rule: 'multi_component_similar',
        score: (stemSimilarity + choicesSimilarity) / 2,
        sourceItem: candidate.id,
        details: `Stem: ${stemSimilarity.toFixed(3)}, Choices: ${choicesSimilarity.toFixed(3)}`
      });
    }

    return flags;
  }

  /**
   * Check if text contains public domain content
   */
  private isPublicDomain(text: string): boolean {
    return this.publicDomainPatterns.some(pattern => pattern.test(text));
  }

  /**
   * Calculate cosine similarity between two texts
   */
  private cosineSimilarity(text1: string, text2: string): number {
    return stringSimilarity.compareTwoStrings(text1, text2);
  }

  /**
   * Calculate average cosine similarity between arrays of texts
   */
  private averageCosineSimilarity(texts1: string[], texts2: string[]): number {
    const minLength = Math.min(texts1.length, texts2.length);
    if (minLength === 0) return 0;
    
    let totalSimilarity = 0;
    for (let i = 0; i < minLength; i++) {
      totalSimilarity += this.cosineSimilarity(texts1[i], texts2[i]);
    }
    
    return totalSimilarity / minLength;
  }

  /**
   * Calculate Jaccard similarity between two arrays
   */
  private jaccardSimilarity(arr1: string[], arr2: string[]): number {
    const set1 = new Set(arr1);
    const set2 = new Set(arr2);
    
    const intersection = new Set(Array.from(set1).filter(x => set2.has(x)));
    const union = new Set(Array.from(set1).concat(Array.from(set2)));
    
    return intersection.size / union.size;
  }

  /**
   * Calculate maximum Rouge-L score between passage chunks
   */
  private maxRougeScore(chunks1: string[], chunks2: string[]): number {
    let maxScore = 0;
    
    for (const chunk1 of chunks1) {
      for (const chunk2 of chunks2) {
        const score = this.rougeLScore(chunk1, chunk2);
        maxScore = Math.max(maxScore, score);
      }
    }
    
    return maxScore;
  }

  /**
   * Calculate Rouge-L F1 score between two text chunks
   */
  private rougeLScore(text1: string, text2: string): number {
    const words1 = text1.split(/\s+/);
    const words2 = text2.split(/\s+/);
    
    // Find longest common subsequence
    const lcs = this.longestCommonSubsequence(words1, words2);
    
    const precision = lcs / words1.length;
    const recall = lcs / words2.length;
    
    if (precision + recall === 0) return 0;
    return (2 * precision * recall) / (precision + recall);
  }

  /**
   * Find length of longest common subsequence
   */
  private longestCommonSubsequence(arr1: string[], arr2: string[]): number {
    const m = arr1.length;
    const n = arr2.length;
    const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
    
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (arr1[i - 1] === arr2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
        }
      }
    }
    
    return dp[m][n];
  }

  /**
   * Determine final status based on flags
   */
  private determineStatus(flags: CopyrightFlag[]): 'pass' | 'quarantine' | 'removed' {
    // Hard fail = immediate removal
    if (flags.some(f => f.type === 'hard_fail')) {
      return 'removed';
    }

    // Compound soft flags = quarantine for review
    const softFlags = flags.filter(f => f.type === 'soft_flag');
    const flagsBySource = new Map<string, CopyrightFlag[]>();
    
    for (const flag of softFlags) {
      const sourceFlags = flagsBySource.get(flag.sourceItem) || [];
      sourceFlags.push(flag);
      flagsBySource.set(flag.sourceItem, sourceFlags);
    }

    // Check for compound flags (2+ soft flags on same source)
    for (const [, sourceFlags] of Array.from(flagsBySource.entries())) {
      if (sourceFlags.length >= 2) {
        return 'quarantine';
      }
      
      // High-confidence soft flag
      if (sourceFlags.some((f: CopyrightFlag) => f.score >= 0.90)) {
        return 'quarantine';
      }
    }

    // Multiple sources flagged
    if (flagsBySource.size >= 2) {
      return 'quarantine';
    }

    return 'pass';
  }

  /**
   * Generate evidence summary for flagged questions
   */
  private generateEvidence(flags: CopyrightFlag[]): string {
    if (flags.length === 0) return '';
    
    const hardFails = flags.filter(f => f.type === 'hard_fail');
    const softFlags = flags.filter(f => f.type === 'soft_flag');
    
    let evidence = '';
    
    if (hardFails.length > 0) {
      evidence += `Hard fails: ${hardFails.map(f => `${f.rule}(${f.score.toFixed(3)})`).join(', ')}`;
    }
    
    if (softFlags.length > 0) {
      if (evidence) evidence += '; ';
      evidence += `Soft flags: ${softFlags.map(f => `${f.rule}(${f.score.toFixed(3)})`).join(', ')}`;
    }
    
    return evidence;
  }

  /**
   * Extract source name from source ID
   */
  private extractSourceName(sourceId: string): string {
    if (sourceId.includes('collegeboard')) return 'College Board';
    if (sourceId.includes('khan')) return 'Khan Academy';
    if (sourceId.includes('grind')) return 'The Grind';
    return 'Unknown Source';
  }

  /**
   * Batch check multiple questions
   */
  async batchCheckQuestions(questions: QuestionContent[]): Promise<CopyrightCheckResult[]> {
    const results: CopyrightCheckResult[] = [];
    
    for (const question of questions) {
      const result = await this.checkQuestion(question);
      results.push(result);
    }
    
    return results;
  }
}