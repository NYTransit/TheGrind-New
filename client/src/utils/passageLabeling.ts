/**
 * Intelligent Passage vs Sentence Labeling System
 * Determines whether to use "Read the following sentence:" or "Read the following passage:"
 */

interface LabelingContext {
  questionStem: string;
  textContent: string;
}

export class PassageLabelingManager {
  // Abbreviations that shouldn't count as sentence endings
  private abbreviations = [
    'Mr', 'Mrs', 'Ms', 'Dr', 'Prof', 'Sr', 'Jr', 'vs', 'etc', 'Inc', 'Corp', 'Ltd',
    'St', 'Ave', 'Blvd', 'Rd', 'Co', 'Vol', 'No', 'pp', 'Fig', 'Ch', 'Sec'
  ];

  /**
   * Count complete sentences in text
   */
  countSentences(text: string): number {
    if (!text || text.trim().length === 0) return 0;

    // Remove quotation marks for sentence counting (Rule 4)
    let cleanText = text.replace(/["'"'"]/g, '');
    
    // Find sentence endings: . ! ? followed by space or end of text
    const sentencePattern = /[.!?](?:\s|$)/g;
    const matches = cleanText.match(sentencePattern) || [];
    
    // Filter out false positives (abbreviations and decimals)
    let sentenceCount = 0;
    let lastIndex = 0;
    
    for (const match of matches) {
      const matchIndex = cleanText.indexOf(match, lastIndex);
      const beforeMatch = cleanText.substring(0, matchIndex);
      
      // Check if this is an abbreviation
      const wordBeforePattern = /\b(\w+)\.$/;
      const wordMatch = beforeMatch.match(wordBeforePattern);
      
      if (wordMatch) {
        const wordBefore = wordMatch[1];
        // Skip if it's a known abbreviation
        if (this.abbreviations.includes(wordBefore)) {
          lastIndex = matchIndex + match.length;
          continue;
        }
      }
      
      // Check if this is a decimal number
      const decimalPattern = /\d+\.\d*$/;
      if (decimalPattern.test(beforeMatch)) {
        lastIndex = matchIndex + match.length;
        continue;
      }
      
      sentenceCount++;
      lastIndex = matchIndex + match.length;
    }
    
    return sentenceCount;
  }

  /**
   * Count words in text
   */
  countWords(text: string): number {
    if (!text || text.trim().length === 0) return 0;
    return text.trim().split(/\s+/).length;
  }

  /**
   * Detect if text contains poetry or bulleted lists
   */
  isPoetryOrList(text: string): boolean {
    // Poetry indicators: multiple line breaks with short lines
    const lines = text.split('\n').filter(line => line.trim().length > 0);
    if (lines.length > 2) {
      const averageLineLength = lines.reduce((sum, line) => sum + line.length, 0) / lines.length;
      if (averageLineLength < 40) return true;
    }
    
    // List indicators
    const listPattern = /^\s*[-•*]\s+/m;
    const numberedListPattern = /^\s*\d+\.\s+/m;
    
    return listPattern.test(text) || numberedListPattern.test(text);
  }

  /**
   * Detect if text contains dialogue
   */
  isDialogue(text: string): boolean {
    // Multiple quoted segments or speech attribution
    const quotedSegments = text.match(/["'"'"'][^"'"'"]*["'"'"']/g) || [];
    const speechAttribution = /\b(said|asked|replied|whispered|shouted|exclaimed)\b/i;
    
    return quotedSegments.length > 1 || speechAttribution.test(text);
  }

  /**
   * Analyze question stem to determine focus type
   */
  analyzeQuestionFocus(questionStem: string): 'word-choice' | 'meaning' | 'phrase-effect' | 'main-idea' | 'tone' | 'structure' | 'other' {
    const stem = questionStem.toLowerCase();
    
    // Word choice questions
    if (stem.includes('effect of the word') || stem.includes('meaning of') || stem.includes('word choice')) {
      return 'word-choice';
    }
    
    // Phrase effect questions
    if (stem.includes('effect of') && (stem.includes('phrase') || stem.includes('expression'))) {
      return 'phrase-effect';
    }
    
    // Main idea questions
    if (stem.includes('main idea') || stem.includes('central idea') || stem.includes('primary purpose')) {
      return 'main-idea';
    }
    
    // Tone questions
    if (stem.includes('tone') || stem.includes('attitude') || stem.includes('mood')) {
      return 'tone';
    }
    
    // Structure questions
    if (stem.includes('structure') || stem.includes('organization') || stem.includes('development')) {
      return 'structure';
    }
    
    return 'other';
  }

  /**
   * Determine the appropriate label based on all rules
   */
  determineLabel(context: LabelingContext): 'sentence' | 'passage' {
    const { questionStem, textContent } = context;
    
    const sentenceCount = this.countSentences(textContent);
    const wordCount = this.countWords(textContent);
    const questionFocus = this.analyzeQuestionFocus(questionStem);
    
    // Rule 5: Edge cases - poetry or lists always use "passage"
    if (this.isPoetryOrList(textContent) || this.isDialogue(textContent)) {
      return 'passage';
    }
    
    // Rule 6: SAT-specific tweaks
    if (questionFocus === 'word-choice' || questionFocus === 'meaning' || questionFocus === 'phrase-effect') {
      if (sentenceCount === 1) {
        return 'sentence';
      }
    }
    
    if (questionFocus === 'main-idea' || questionFocus === 'tone' || questionFocus === 'structure') {
      return 'passage'; // Even for single long sentences
    }
    
    // Rule 3: Override for short fragments
    if (wordCount < 15) {
      return 'sentence';
    }
    
    if (wordCount < 40 && sentenceCount > 1) {
      return 'passage';
    }
    
    // Rule 2: Primary rule
    if (sentenceCount === 1) {
      return 'sentence';
    } else if (sentenceCount >= 2) {
      return 'passage';
    }
    
    // Default fallback
    return wordCount > 40 ? 'passage' : 'sentence';
  }

  /**
   * Generate the complete label text
   */
  generateLabel(context: LabelingContext): string {
    const label = this.determineLabel(context);
    return label === 'sentence' 
      ? 'Read the following sentence:'
      : 'Read the following passage:';
  }

  /**
   * Analyze and explain the labeling decision (for debugging)
   */
  explainDecision(context: LabelingContext): {
    label: 'sentence' | 'passage';
    reasoning: string;
    stats: {
      sentenceCount: number;
      wordCount: number;
      questionFocus: string;
    };
  } {
    const { questionStem, textContent } = context;
    
    const sentenceCount = this.countSentences(textContent);
    const wordCount = this.countWords(textContent);
    const questionFocus = this.analyzeQuestionFocus(questionStem);
    const label = this.determineLabel(context);
    
    let reasoning = '';
    
    if (this.isPoetryOrList(textContent)) {
      reasoning = 'Poetry or list format detected - always use "passage"';
    } else if (this.isDialogue(textContent)) {
      reasoning = 'Dialogue detected - always use "passage"';
    } else if (questionFocus === 'word-choice' && sentenceCount === 1) {
      reasoning = 'Word choice question with single sentence - use "sentence"';
    } else if (['main-idea', 'tone', 'structure'].includes(questionFocus)) {
      reasoning = 'Main idea/tone/structure question - use "passage"';
    } else if (wordCount < 15) {
      reasoning = 'Short fragment (<15 words) - use "sentence"';
    } else if (wordCount < 40 && sentenceCount > 1) {
      reasoning = 'Short text with multiple sentences - use "passage"';
    } else if (sentenceCount === 1) {
      reasoning = 'Single complete sentence - use "sentence"';
    } else {
      reasoning = 'Multiple sentences - use "passage"';
    }
    
    return {
      label,
      reasoning,
      stats: {
        sentenceCount,
        wordCount,
        questionFocus
      }
    };
  }
}

export const passageLabelingManager = new PassageLabelingManager();