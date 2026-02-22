/**
 * Text formatting utilities for SAT questions and passages
 */

import { MathRenderer } from './mathRenderer';

const mathRenderer = new MathRenderer();

/**
 * Enhanced math formatting for proper display of variables and exponents
 */
function formatMathExpression(text: string): string {
  if (!text) return '';
  
  // Use the advanced math renderer with enhanced formatting
  return mathRenderer.autoRender(text);
}

/**
 * Clean LaTeX commands for plain text display (legacy function)
 */
function cleanLatexInText(text: string): string {
  return formatMathExpression(text);
}

/**
 * Cleans SQL escape characters from explanation text for display to students
 * Removes backslash escapes commonly found in database-stored text
 */
/**
 * Enhanced math formatting function for external use
 */
export function formatMathText(text: string): string {
  return formatMathExpression(text);
}

export function cleanExplanationText(text: string): string {
  if (!text) return text;
  
  let cleaned = text
    // Remove escaped single quotes (\') 
    .replace(/\\'/g, "'")
    // Remove escaped double quotes (\")
    .replace(/\\"/g, '"')
    // Remove escaped backslashes (\\)
    .replace(/\\\\/g, '\\')
    // Remove any remaining isolated backslashes before common characters
    .replace(/\\([(){}[\]])/g, '$1')
    // Clean up any double spaces that may result
    .replace(/\s{2,}/g, ' ')
    .trim();
  
  // Only apply math formatting if LaTeX is actually detected
  if (mathRenderer.containsLatex(cleaned)) {
    return formatMathExpression(cleaned);
  }
  
  return cleaned;
}

/**
 * Converts underscore-delimited text to HTML underline tags with phrase boundary detection
 * Example: "_The skills I gained_" becomes "<u>The skills I gained</u>"
 * Enhanced to detect incomplete phrase boundaries and extend underlines appropriately
 */
export function convertUnderscoresToUnderlines(text: string): string {
  // First, detect all underscore patterns
  const underlinePattern = /_([^_]+)_/g;
  
  return text.replace(underlinePattern, (match, content) => {
    // Check if underline needs extension based on phrase boundaries
    const extendedContent = detectAndExtendPhraseUnderline(text, content, match);
    return `<u>${extendedContent}</u>`;
  });
}

/**
 * Detects incomplete phrase boundaries in underlined text and suggests extensions
 * Handles common SAT grammar patterns where underlines are too short
 */
function detectAndExtendPhraseUnderline(fullText: string, underlinedContent: string, originalMatch: string): string {
  // Find the position of the underlined content in the full text
  const matchIndex = fullText.indexOf(originalMatch);
  if (matchIndex === -1) return underlinedContent;
  
  const beforeMatch = fullText.substring(0, matchIndex);
  const afterMatchStart = matchIndex + originalMatch.length;
  const afterMatch = fullText.substring(afterMatchStart);
  
  let extendedContent = underlinedContent;
  
  // Pattern 1: "has the responsibility" followed by "of ensuring" 
  // Should be "has the responsibility of ensuring"
  if (underlinedContent.includes('responsibility') && afterMatch.startsWith(' of ensuring')) {
    extendedContent += ' of ensuring';
  }
  
  // Pattern 2: "has the ability" followed by "to complete"
  // Should be "has the ability to complete"
  if (underlinedContent.includes('ability') && afterMatch.startsWith(' to ')) {
    const nextWords = afterMatch.match(/^ to (\w+(?:\s+\w+){0,2})/);
    if (nextWords) {
      extendedContent += nextWords[0];
    }
  }
  
  // Pattern 3: "is responsible" followed by "for ensuring"
  // Should be "is responsible for ensuring"
  if (underlinedContent.includes('responsible') && afterMatch.startsWith(' for ')) {
    const nextWords = afterMatch.match(/^ for (\w+(?:\s+\w+){0,2})/);
    if (nextWords) {
      extendedContent += nextWords[0];
    }
  }
  
  // Pattern 4: Modal verbs followed by infinitive phrases
  // "should be" followed by "able to" -> "should be able to"
  if (underlinedContent.match(/\b(should|could|would|might|may)\s+(be|have)$/) && 
      afterMatch.match(/^\s+(able to|required to|expected to)/)) {
    const nextPhrase = afterMatch.match(/^\s+(able to|required to|expected to)/);
    if (nextPhrase) {
      extendedContent += ' ' + nextPhrase[1];
    }
  }
  
  // Pattern 5: Prepositional phrase completion
  // "in order" followed by "to complete" -> "in order to complete"
  if (underlinedContent.endsWith('order') && afterMatch.startsWith(' to ')) {
    const nextWords = afterMatch.match(/^ to (\w+(?:\s+\w+){0,2})/);
    if (nextWords) {
      extendedContent += nextWords[0];
    }
  }
  
  // Pattern 6: Gerund phrase completion
  // "by providing" followed by "students with" -> "by providing students with"
  if (underlinedContent.endsWith('ing') && afterMatch.match(/^\s+\w+\s+with/)) {
    const nextPhrase = afterMatch.match(/^\s+(\w+\s+with)/);
    if (nextPhrase) {
      extendedContent += ' ' + nextPhrase[1];
    }
  }
  
  return extendedContent;
}

/**
 * Validates that underlined text creates grammatical substitutions
 * Returns warnings if phrase boundaries appear incomplete
 */
export function validateUnderlineBoundaries(text: string, answerChoices: string[]): {
  isValid: boolean;
  warnings: string[];
  suggestions: string[];
} {
  const warnings: string[] = [];
  const suggestions: string[] = [];
  
  // Extract underlined content
  const underlineMatches = text.match(/_([^_]+)_/g);
  if (!underlineMatches) {
    return { isValid: true, warnings: [], suggestions: [] };
  }
  
  for (const match of underlineMatches) {
    const content = match.replace(/_/g, '');
    
    // Test each answer choice by substitution
    let validSubstitutions = 0;
    const substitutionResults: string[] = [];
    
    for (const choice of answerChoices) {
      const substituted = text.replace(match, choice);
      const isGrammatical = checkBasicGrammar(substituted);
      if (isGrammatical) {
        validSubstitutions++;
      }
      substitutionResults.push(`"${choice}" -> ${isGrammatical ? 'VALID' : 'INVALID'}`);
    }
    
    // If no substitutions work, the underline is likely too short
    if (validSubstitutions === 0) {
      warnings.push(`No answer choices create grammatical sentences when substituted for "${content}"`);
      suggestions.push(`Extend underline to include complete phrase boundary`);
      
      // Specific pattern detection
      const afterMatch = text.split(match)[1];
      if (afterMatch) {
        if (afterMatch.startsWith(' of ')) {
          suggestions.push(`Consider extending underline to include "of ..." phrase`);
        }
        if (afterMatch.startsWith(' to ')) {
          suggestions.push(`Consider extending underline to include "to ..." phrase`);
        }
        if (afterMatch.startsWith(' for ')) {
          suggestions.push(`Consider extending underline to include "for ..." phrase`);
        }
      }
    } else if (validSubstitutions < answerChoices.length * 0.5) {
      warnings.push(`Only ${validSubstitutions}/${answerChoices.length} answer choices work with current underline`);
    }
  }
  
  return {
    isValid: warnings.length === 0,
    warnings,
    suggestions
  };
}

/**
 * Basic grammar checker for substituted sentences
 * Detects common grammatical errors after substitution
 */
function checkBasicGrammar(sentence: string): boolean {
  // Remove extra whitespace
  const cleaned = sentence.replace(/\s+/g, ' ').trim();
  
  // Check for double prepositions (e.g., "ensures of ensuring")
  if (cleaned.match(/\b(ensures?|provides?|gives?|makes?)\s+(of|for|to)\s+\w+ing\b/)) {
    return false;
  }
  
  // Check for double modals (e.g., "should be able to can")
  if (cleaned.match(/\b(should|could|would|might|may)\s+(be|have)\s+(able|required|expected)\s+to\s+(can|could|should|would|might|may)\b/)) {
    return false;
  }
  
  // Check for broken infinitive structures (e.g., "to to complete")
  if (cleaned.match(/\bto\s+to\s+\w+/)) {
    return false;
  }
  
  // Check for missing prepositions after certain words
  if (cleaned.match(/\b(responsible|capable|aware)\s+ensuring\b/) && 
      !cleaned.match(/\b(responsible|capable|aware)\s+(for|of)\s+ensuring\b/)) {
    return false;
  }
  
  return true;
}

/**
 * Converts foreign currencies to USD for consistency
 */
export function convertCurrenciesToUSD(text: string): string {
  if (!text) return text;
  
  let converted = text;
  
  // British Pounds (£) - 1 GBP ≈ 1.27 USD
  converted = converted.replace(/£(\d+(?:,\d{3})*(?:\.\d{2})?)/g, (match, amount) => {
    const num = parseFloat(amount.replace(/,/g, ''));
    const usd = num * 1.27;
    if (usd >= 1000000000) return `$${(usd / 1000000000).toFixed(1)} billion`;
    if (usd >= 1000000) return `$${(usd / 1000000).toFixed(1)} million`;
    if (usd >= 1000) return `$${(usd / 1000).toFixed(0)}k`;
    return `$${Math.round(usd)}`;
  });
  
  // Euros (€) - 1 EUR ≈ 1.09 USD
  converted = converted.replace(/€(\d+(?:,\d{3})*(?:\.\d{2})?)/g, (match, amount) => {
    const num = parseFloat(amount.replace(/,/g, ''));
    const usd = num * 1.09;
    if (usd >= 1000000000) return `$${(usd / 1000000000).toFixed(1)} billion`;
    if (usd >= 1000000) return `$${(usd / 1000000).toFixed(1)} million`;
    if (usd >= 1000) return `$${(usd / 1000).toFixed(0)}k`;
    return `$${Math.round(usd)}`;
  });
  
  // Japanese Yen (¥) - 1 JPY ≈ 0.0067 USD
  converted = converted.replace(/¥(\d+(?:,\d{3})*)/g, (match, amount) => {
    const num = parseFloat(amount.replace(/,/g, ''));
    const usd = num * 0.0067;
    if (usd >= 1000000000) return `$${(usd / 1000000000).toFixed(1)} billion`;
    if (usd >= 1000000) return `$${(usd / 1000000).toFixed(1)} million`;
    if (usd >= 1000) return `$${(usd / 1000).toFixed(0)}k`;
    return `$${Math.round(usd)}`;
  });
  
  return converted;
}

/**
 * Renders passage with single source of truth - only from passage field
 */
export function renderPassageWithSingleSource(passage: string | null, stem: string): {
  displayPassage: string;
  displayStem: string;
  needsCleanup: boolean;
} {
  // Rule: Always display only the passage field, never echo passage-like text from stem
  if (passage && passage.trim()) {
    // Clean stem of any passage-like content if it exists
    let cleanStem = stem;
    
    // Remove "Read the passage below:" type prefixes
    cleanStem = cleanStem.replace(/^.*?read\s+the\s+passage[^:]*:?\s*/i, '');
    
    // Remove quoted blocks longer than 150 characters
    cleanStem = cleanStem.replace(/"[^"]{150,}"/g, '');
    
    // Flag if cleaning was needed
    const needsCleanup = cleanStem !== stem;
    
    return {
      displayPassage: formatPassageText(passage),
      displayStem: formatQuestionText(cleanStem.trim()),
      needsCleanup
    };
  }
  
  return {
    displayPassage: '',
    displayStem: formatQuestionText(stem),
    needsCleanup: false
  };
}

/**
 * Processes passage text to ensure proper formatting for display
 */
export function formatPassageText(text: string): string {
  if (!text) return '';
  
  // Remove "Passage:" prefix if it exists at the start
  let formatted = text.replace(/^\s*Passage\s*:\s*/i, '');
  
  // Remove "Passage X:" prefix variations (e.g., "Passage 1:", "Passage 2:", etc.)
  formatted = formatted.replace(/^\s*Passage\s+\d+\s*:\s*/i, '');
  
  // Remove "```html" artifacts and similar code block markers
  formatted = formatted.replace(/```\w*\s*/g, '');
  formatted = formatted.replace(/```\s*/g, '');
  
  // Fix broken HTML tags that appear as raw text
  // This handles cases where HTML tags are showing as literal text instead of being rendered
  formatted = formatted.replace(/&lt;/g, '<');
  formatted = formatted.replace(/&gt;/g, '>');
  formatted = formatted.replace(/&amp;/g, '&');
  
  // Clean up broken paragraph tags and normalize HTML structure
  // Remove broken opening/closing paragraph patterns like "</p> <p>"
  formatted = formatted.replace(/<\/p>\s*<p>/g, '</p>\n<p>');
  
  // If the text starts with <p> tags, clean them up properly
  if (formatted.includes('<p>') || formatted.includes('</p>')) {
    // Already has HTML paragraph structure, just clean it up
    formatted = formatted.replace(/^\s*<p>/i, ''); // Remove opening <p> at start
    formatted = formatted.replace(/<\/p>\s*$/i, ''); // Remove closing </p> at end
    formatted = formatted.replace(/<\/p>\s*<p>/g, '</p>\n\n<p>'); // Add proper spacing between paragraphs
    
    // Split into paragraphs and wrap each properly
    const paragraphs = formatted.split('</p>').filter(p => p.trim());
    formatted = paragraphs.map(p => {
      const cleaned = p.replace(/<p>/g, '').trim();
      return cleaned ? `<p>${cleaned}</p>` : '';
    }).filter(p => p).join('\n\n');
  } else {
    // No HTML structure, apply normal formatting
    // Convert foreign currencies to USD
    formatted = convertCurrenciesToUSD(formatted);
    
    // Convert underscores to underlines
    formatted = convertUnderscoresToUnderlines(formatted);
    
    // Only apply math formatting if LaTeX is actually detected
    if (mathRenderer.containsLatex(formatted)) {
      formatted = formatMathExpression(formatted);
    }
    
    // Normalize line spacing: single line breaks for new sentences, preserve paragraph breaks
    formatted = formatted.replace(/\n\s*\n\s*\n+/g, '\n\n'); // Triple+ newlines become double
    formatted = formatted.replace(/\n\s*\n/g, '</p><p>'); // Double newlines become paragraph breaks
    formatted = formatted.replace(/\n/g, '<br>'); // Single newlines become line breaks
    
    // Wrap in paragraph tags if we created any paragraph breaks
    if (formatted.includes('</p><p>')) {
      formatted = '<p>' + formatted + '</p>';
    }
  }
  
  return formatted;
}

/**
 * Processes question stem text for proper formatting
 */
export function formatQuestionText(text: string): string {
  if (!text) return '';
  
  // Convert foreign currencies to USD
  let formatted = convertCurrenciesToUSD(text);
  
  // Convert underscores to underlines for question stems too
  formatted = convertUnderscoresToUnderlines(formatted);
  
  // Only apply math formatting if LaTeX is actually detected
  if (mathRenderer.containsLatex(formatted)) {
    formatted = formatMathExpression(formatted);
  }
  
  // Fix embedded passages that aren't properly separated
  // Handle dual passages: "Passage 1: ... Passage 2: ... Question"
  if (formatted.includes('Passage 1:') && formatted.includes('Passage 2:')) {
    // Add proper line breaks for dual passages
    formatted = formatted.replace(/\s*Passage\s+1:\s*/i, '\n\nPassage 1: ');
    formatted = formatted.replace(/\s*Passage\s+2:\s*/i, '\n\nPassage 2: ');
    
    // Add line break before the question
    formatted = formatted.replace(/\s+(What|Which|How|Where|When|Why|The\s+author|According|Based|In)/i, '\n\n$1');
  }
  // Handle single passage with question
  else if (formatted.includes('Passage:') && !formatted.match(/^(What|Which|How|Where|When|Why)/)) {
    // Try to separate passage content from question
    const passageMatch = formatted.match(/^(.*)Passage:\s*(.+?)\s+(Question:\s*)?(What|Which|How|Where|When|Why|The\s+author)/i);
    
    if (passageMatch) {
      const [, prefix, passageContent, questionLabel, questionStart] = passageMatch;
      const questionPart = formatted.substring(formatted.lastIndexOf(questionStart));
      
      // Format as properly separated content
      // This will be handled by the passage extraction, so just return the question part
      formatted = questionStart + questionPart.substring(questionStart.length);
    }
  }
  
  // Remove redundant "Question:" prefixes at the start
  formatted = formatted.replace(/^\s*Question:\s*/i, '');
  
  return formatted;
}

/**
 * Generate intelligent "sentence" vs "passage" label based on content and question context
 */
export function generatePassageLabel(passageText: string, questionStem: string): string {
  // For now, implement a simple version of the labeling logic directly
  // to avoid module loading issues in the React context
  
  if (!passageText || !questionStem) return 'Read the following passage:';
  
  // Check for multiple passages by looking for "Passage" labels
  const hasMultiplePassages = passageText.includes('Passage 2') || 
                              passageText.includes('Passage 1') ||
                              questionStem.toLowerCase().includes('both passages') ||
                              questionStem.toLowerCase().includes('each passage') ||
                              questionStem.toLowerCase().includes('two passages');
  
  // If we detect multiple passages, use plural form
  if (hasMultiplePassages) {
    return 'Read the following passages:';
  }
  
  // Count sentences (basic implementation)
  const sentenceEndings = passageText.match(/[.!?](?:\s|$)/g) || [];
  const sentenceCount = sentenceEndings.length;
  
  // Count words
  const wordCount = passageText.trim().split(/\s+/).length;
  
  // Check if it's a word choice question
  const isWordChoiceQuestion = questionStem.toLowerCase().includes('effect of the word') || 
                              questionStem.toLowerCase().includes('meaning of') ||
                              questionStem.toLowerCase().includes('word choice');
  
  // SAT-specific rule: word choice questions with single sentences prefer "sentence"
  if (isWordChoiceQuestion && sentenceCount === 1) {
    return 'Read the following sentence:';
  }
  
  // Short fragments (under 15 words) use "sentence"
  if (wordCount < 15) {
    return 'Read the following sentence:';
  }
  
  // Primary rule: single sentence vs multiple sentences
  if (sentenceCount === 1) {
    return 'Read the following sentence:';
  } else {
    return 'Read the following passage:';
  }
}

/**
 * Extracts embedded passages from question stem and returns formatted data
 * Handles questions where passages are embedded in the stem rather than stored separately
 * 
 * IMPORTANT: This function now enforces single source of truth rules:
 * - Only extracts LONG passages (reading comprehension)
 * - Ignores short quoted sentences (writing/grammar questions)
 * - Never duplicates content between passage box and question stem
 */
export function extractEmbeddedPassages(stemHtml: string): {
  passages?: string;
  questionOnly: string;
} {
  if (!stemHtml) return { questionOnly: '' };
  
  // Check if there are passage references in the text
  // Also check for questions that reference "the passage" without explicit "Passage:" markers
  const hasPassageReference = stemHtml.includes('Passage') || 
                             /\b(in|from|according to)\s+the\s+passage\b/i.test(stemHtml) ||
                             /\bas\s+used\s+in\s+the\s+passage\b/i.test(stemHtml);
  
  if (!hasPassageReference) {
    return { questionOnly: formatQuestionText(stemHtml) };
  }
  
  // First check: Does this look like a writing/grammar question with a quoted sentence?
  // These should NOT be extracted as passages, but allow passage extraction if "Passage:" is found
  const hasQuotedSentence = /[""]([^""]{20,200})[""]/.test(stemHtml);
  const isStructureQuestion = /structure.*sentence|effect.*meaning|sentence.*affect/i.test(stemHtml);
  
  if (hasQuotedSentence && isStructureQuestion && !stemHtml.includes('Passage:')) {
    // This is a writing question with a quoted sentence and no explicit passage - do NOT extract passages
    return { questionOnly: formatQuestionText(stemHtml) };
  }
  
  // Pattern to split on "Passage X:" followed by content
  // This handles both "Passage 1:" and "Passage:" formats
  const parts = stemHtml.split(/(Passage\s*\d*\s*:)/i);
  
  if (parts.length <= 1) {
    // No explicit passage markers found, but we detected passage references
    // Check if there's a long block of text that might be an unmarked passage
    // followed by a question that references "the passage"
    if (/\bas\s+used\s+in\s+the\s+passage\b/i.test(stemHtml)) {
      // Look for patterns where there's substantial text before the question
      const questionMatch = stemHtml.match(/^(.+?)\s+(As\s+used\s+in\s+the\s+passage[^?]+\?)(.*)$/is);
      if (questionMatch) {
        const [, possiblePassage, question, remainder] = questionMatch;
        // If the first part is substantial (likely a passage), extract it
        const wordCount = possiblePassage.trim().split(/\s+/).length;
        if (wordCount > 50) { // More than 50 words suggests it's a passage
          return {
            passages: possiblePassage.trim(),
            questionOnly: (question + remainder).trim()
          };
        }
      }
    }
    return { questionOnly: formatQuestionText(stemHtml) };
  }
  
  let passages = '';
  let questionOnly = '';
  let foundPassages = false;
  let passageCount = 0;
  let hasNumberedPassage = false;
  let extractedPassages: string[] = [];
  
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    
    // If this part is a passage label (like "Passage 1:")
    if (/^Passage\s*\d*\s*:$/i.test(part)) {
      foundPassages = true;
      passageCount++;
      
      // Check if this passage is numbered
      if (/\d/.test(part)) {
        hasNumberedPassage = true;
      }
      
      // Get the next part (passage content)
      if (i + 1 < parts.length) {
        const content = parts[i + 1].trim();
        // Extract passage content until we hit a question or another passage
        let passageContent = content;
        
        // Look for question indicators - be more comprehensive to catch all question patterns
        const questionPatterns = [
          /\bQuestion:\s*(Which|What|How|Where|When|Why|In\s+this\s+sentence|According\s+to|The\s+author|Based\s+on)/i,
          /\b(Which|What|How|Where|When|Why)\s+choice\s+provides/i,
          /\b(Which|What|How|Where|When|Why)\s+word\s+best/i,
          /\b(Which|What|How|Where|When|Why)\s+[^?]*\?/i
        ];
        
        let questionStart = -1;
        for (const pattern of questionPatterns) {
          const match = passageContent.search(pattern);
          if (match !== -1 && (questionStart === -1 || match < questionStart)) {
            questionStart = match;
          }
        }
        
        if (questionStart !== -1) {
          // Split at the question
          const purePassage = passageContent.substring(0, questionStart).trim();
          const remainingQuestion = passageContent.substring(questionStart).trim();
          
          // Clean up the pure passage - remove trailing HTML tags, question remnants, and trailing punctuation
          let cleanedPassage = purePassage
            .replace(/\s*<\/p>\s*$/, '')
            .replace(/\s*Question:\s*$/, '')
            .replace(/\s*\.\s*$/, '.')  // Normalize ending punctuation
            .trim();
          
          // Only extract if we have substantial passage content (not just a sentence)
          if (cleanedPassage.length > 50) {
            extractedPassages.push(`<strong>${part}</strong><br>${cleanedPassage}`);
            questionOnly += ' ' + remainingQuestion.replace(/^Question:\s*/i, '');
          } else {
            // Too short to be a passage, treat as inline content
            extractedPassages.push(`<strong>${part}</strong><br>${passageContent}`);
          }
        } else {
          extractedPassages.push(`<strong>${part}</strong><br>${passageContent}`);
        }
        
        i++; // Skip the content part in next iteration
      }
    } else if (!foundPassages) {
      // This is before any passages, likely part of question
      questionOnly = part + ' ' + questionOnly;
    } else {
      // This is after passages, likely the actual question
      questionOnly += part;
    }
  }
  
  // Additional validation: Only extract LONG passages (reading comprehension)
  // Do not extract short quoted sentences that should remain inline
  if (foundPassages && extractedPassages.length > 0) {
    const combinedText = extractedPassages.join(' ');
    const wordCount = combinedText.split(/\s+/).length;
    const sentenceCount = (combinedText.match(/[.!?]/g) || []).length;
    
    // Rule: Don't extract if this looks like a short quoted sentence
    // Writing questions typically have 15-50 words, reading passages have 100+ words
    if (wordCount < 80 && sentenceCount <= 2) {
      // This looks like a writing question with a quoted sentence - keep it inline
      return { questionOnly: formatQuestionText(stemHtml) };
    }
    
    // Additional check: if the question is about a specific sentence that doesn't appear in the passage,
    // this indicates a data mismatch - don't display the unrelated passage
    const questionSentenceMatch = questionOnly.match(/"([^"]+)"/);
    if (questionSentenceMatch) {
      const questionSentence = questionSentenceMatch[1];
      // If the sentence in the question doesn't appear in the extracted passage, skip passage display
      if (!combinedText.includes(questionSentence)) {
        return { questionOnly: formatQuestionText(stemHtml) };
      }
    }
  }
  
  // If we have multiple passages and some are unlabeled, fix the labeling
  if (passageCount > 1 && !hasNumberedPassage) {
    // All passages are unlabeled "Passage:", so number them
    for (let i = 0; i < extractedPassages.length; i++) {
      extractedPassages[i] = extractedPassages[i].replace(/^<strong>Passage\s*:<\/strong>/, `<strong>Passage ${i + 1}:</strong>`);
    }
  } else if (passageCount > 1 && extractedPassages.some(p => /<strong>Passage\s*:<\/strong>/.test(p))) {
    // Mixed labeled/unlabeled - fix unlabeled ones
    let nextNumber = 1;
    for (let i = 0; i < extractedPassages.length; i++) {
      if (/<strong>Passage\s*:<\/strong>/.test(extractedPassages[i])) {
        extractedPassages[i] = extractedPassages[i].replace(/<strong>Passage\s*:<\/strong>/, `<strong>Passage ${nextNumber}:</strong>`);
      }
      nextNumber++;
    }
  } else if (passageCount === 2 && extractedPassages.length === 2) {
    // Special case: two passages where one might be unlabeled
    if (!extractedPassages[0].includes('Passage 1') && !extractedPassages[0].includes('<strong>Passage:</strong>')) {
      // First passage has no label, add it
      extractedPassages[0] = `<strong>Passage 1:</strong><br>${extractedPassages[0]}`;
    } else if (extractedPassages[0].includes('<strong>Passage:</strong>') && !extractedPassages[0].includes('Passage 1')) {
      // First passage has generic label, make it specific
      extractedPassages[0] = extractedPassages[0].replace('<strong>Passage:</strong>', '<strong>Passage 1:</strong>');
    }
  }
  
  // Join all passages with proper spacing - double line break between passages
  passages = extractedPassages.join('<br><br><br>');
  
  // Clean up the results - preserve intended spacing between passages
  passages = passages
    .replace(/(<br\s*\/?>){4,}/g, '<br><br><br>') // Collapse excessive breaks to max 3
    .replace(/^(<br\s*\/?>)*\s*/, '')
    .trim();
    
  questionOnly = questionOnly
    .replace(/(<br\s*\/?>){2,}/g, '<br><br>')
    .replace(/^(<br\s*\/?>)*\s*/, '')
    .trim();
  
  if (passages && foundPassages) {
    return {
      passages: formatPassageText(passages),
      questionOnly: formatQuestionText(questionOnly)
    };
  }
  
  return { questionOnly: formatQuestionText(stemHtml) };
}