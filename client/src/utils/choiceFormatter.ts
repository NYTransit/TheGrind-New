/**
 * Answer Choice Formatting Utilities
 * Handles LaTeX rendering and text cleanup for answer choices
 */
import { convertCurrenciesToUSD, convertUnderscoresToUnderlines } from './text-formatting';
import { MathRenderer } from './mathRenderer';

const mathRenderer = new MathRenderer();

/**
 * Clean LaTeX commands for plain text display
 */
function cleanLatexInText(text: string): string {
  if (!text) return '';
  
  let cleaned = text;
  
  // Convert fractions: \frac{a}{b} -> (a)/(b)
  cleaned = cleaned.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)');
  
  // Convert common math symbols
  cleaned = cleaned.replace(/\\pi\b/g, 'π');
  cleaned = cleaned.replace(/\\times\b/g, '×');
  cleaned = cleaned.replace(/\\text\{([^}]*)\}/g, '$1');
  
  // Remove math delimiters
  cleaned = cleaned.replace(/\\\(/g, '');
  cleaned = cleaned.replace(/\\\)/g, '');
  cleaned = cleaned.replace(/\\\[/g, '');
  cleaned = cleaned.replace(/\\\]/g, '');
  
  // Remove remaining backslashes before single characters
  cleaned = cleaned.replace(/\\([a-zA-Z])/g, '$1');
  
  // Remove any remaining lone backslashes
  cleaned = cleaned.replace(/\\/g, '');
  
  return cleaned;
}

/**
 * Format answer choice text with LaTeX rendering
 */
export function formatChoiceText(text: string): string {
  if (!text) return '';
  
  // Remove existing A)/B)/C)/D) prefixes to prevent duplication
  let formatted = text.replace(/^[A-D]\)\s*/, '');
  
  // Convert foreign currencies to USD
  formatted = convertCurrenciesToUSD(formatted);
  
  // Convert underscores to underlines
  formatted = convertUnderscoresToUnderlines(formatted);
  
  // Apply enhanced math formatting (includes LaTeX cleanup)
  formatted = mathRenderer.autoRender(formatted);
  
  return formatted;
}

/**
 * Format all answer choices in a question
 */
export function formatAllChoices(choices: {
  a: string;
  b: string;
  c: string;
  d: string;
}): {
  a: string;
  b: string;
  c: string;
  d: string;
} {
  return {
    a: formatChoiceText(choices.a),
    b: formatChoiceText(choices.b),
    c: formatChoiceText(choices.c),
    d: formatChoiceText(choices.d)
  };
}