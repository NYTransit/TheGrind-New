/**
 * LaTeX Math Rendering and Cleanup Utilities
 * Converts LaTeX math notation to readable format with fallback cleanup
 */

export class MathRenderer {
  // Common LaTeX commands that indicate math content
  private latexPatterns = [
    /\\frac\{[^}]*\}\{[^}]*\}/g,
    /\\pi\b/g,
    /\\sqrt\{[^}]*\}/g,
    /\\times\b/g,
    /\\text\{[^}]*\}/g,
    /\\(?:sin|cos|tan|log|ln)\b/g,
    /\\(?:alpha|beta|gamma|delta|theta|phi|psi|omega)\b/g,
    /\\(?:sum|int|prod|lim)\b/g,
    /\\(?:infty|partial|nabla)\b/g,
    /\\\\/g, // Line breaks
    /\\\(/g, // Inline math start
    /\\\)/g, // Inline math end
    /\\\[/g, // Display math start
    /\\\]/g  // Display math end
  ];

  /**
   * Check if text contains LaTeX commands
   */
  containsLatex(text: string): boolean {
    if (!text) return false;
    
    // Check for backslash followed by letters (LaTeX commands)
    if (text.includes('\\') && /\\[a-zA-Z]/.test(text)) {
      return true;
    }
    
    // Check for specific LaTeX patterns
    return this.latexPatterns.some(pattern => pattern.test(text));
  }

  /**
   * Clean LaTeX for plain text display (fallback when math rendering fails)
   */
  cleanLatexToPlainText(text: string): string {
    if (!text) return '';
    
    let cleaned = text;
    
    // Convert fractions: \frac{a}{b} -> a/b
    cleaned = cleaned.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)');
    
    // Convert common math symbols
    cleaned = cleaned.replace(/\\pi\b/g, 'π');
    cleaned = cleaned.replace(/\\times\b/g, '×');
    cleaned = cleaned.replace(/\\cdot\b/g, '·');
    cleaned = cleaned.replace(/\\pm\b/g, '±');
    cleaned = cleaned.replace(/\\mp\b/g, '∓');
    cleaned = cleaned.replace(/\\div\b/g, '÷');
    cleaned = cleaned.replace(/\\neq\b/g, '≠');
    cleaned = cleaned.replace(/\\leq\b/g, '≤');
    cleaned = cleaned.replace(/\\geq\b/g, '≥');
    cleaned = cleaned.replace(/\\approx\b/g, '≈');
    cleaned = cleaned.replace(/\\infty\b/g, '∞');
    
    // Convert Greek letters
    cleaned = cleaned.replace(/\\alpha\b/g, 'α');
    cleaned = cleaned.replace(/\\beta\b/g, 'β');
    cleaned = cleaned.replace(/\\gamma\b/g, 'γ');
    cleaned = cleaned.replace(/\\delta\b/g, 'δ');
    cleaned = cleaned.replace(/\\theta\b/g, 'θ');
    cleaned = cleaned.replace(/\\phi\b/g, 'φ');
    cleaned = cleaned.replace(/\\psi\b/g, 'ψ');
    cleaned = cleaned.replace(/\\omega\b/g, 'ω');
    
    // Convert functions
    cleaned = cleaned.replace(/\\sin\b/g, 'sin');
    cleaned = cleaned.replace(/\\cos\b/g, 'cos');
    cleaned = cleaned.replace(/\\tan\b/g, 'tan');
    cleaned = cleaned.replace(/\\log\b/g, 'log');
    cleaned = cleaned.replace(/\\ln\b/g, 'ln');
    
    // Convert text commands: \text{arg} -> arg
    cleaned = cleaned.replace(/\\text\{([^}]*)\}/g, '$1');
    
    // Convert square roots: \sqrt{x} -> √(x)
    cleaned = cleaned.replace(/\\sqrt\{([^}]*)\}/g, '√($1)');
    
    // Remove math delimiters
    cleaned = cleaned.replace(/\\\(/g, '');
    cleaned = cleaned.replace(/\\\)/g, '');
    cleaned = cleaned.replace(/\\\[/g, '');
    cleaned = cleaned.replace(/\\\]/g, '');
    
    // Remove remaining backslashes before single characters
    cleaned = cleaned.replace(/\\([a-zA-Z])/g, '$1');
    
    // Clean up empty braces
    cleaned = cleaned.replace(/\{\}/g, '');
    
    // Remove any remaining lone backslashes
    cleaned = cleaned.replace(/\\/g, '');
    
    return cleaned;
  }

  /**
   * Render LaTeX using KaTeX (preferred) or fallback to plain text
   */
  renderLatex(text: string): string {
    if (!text) return '';
    
    // For now, use the plain text fallback
    // In a production environment, you would integrate KaTeX here
    if (this.containsLatex(text)) {
      return this.cleanLatexToPlainText(text);
    }
    
    return text;
  }

  /**
   * Enhanced math formatting for variables and exponents
   */
  formatMathInText(text: string): string {
    if (!text) return '';
    
    let formatted = text;
    
    // Define lookup objects with proper typing
    const superscripts: Record<string, string> = {
      '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
      '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
    };
    
    const subscripts: Record<string, string> = {
      '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
      '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉'
    };
    
    // Convert exponents: x^2 -> x²
    formatted = formatted.replace(/([a-zA-Z])(\d*)\^(-?\d+)/g, (match, variable, variableSubscript, exponent) => {
      const superscript = exponent.split('').map((char: string) => superscripts[char] || char).join('');
      
      if (variableSubscript) {
        const subScript = variableSubscript.split('').map((char: string) => subscripts[char] || char).join('');
        return `<strong><em>${variable}</em></strong>${subScript}${superscript}`;
      }
      return `<strong><em>${variable}</em></strong>${superscript}`;
    });
    
    // Bold single variables that don't have exponents
    // But skip common English words and articles
    formatted = formatted.replace(/\b([a-zA-Z])(\d*)\b(?!\^)/g, (match, letter, letterSubscript) => {
      // Skip if it's part of a longer word or common function names
      if (match.length > 3 || /^(sin|cos|tan|log|exp|abs|min|max)/.test(match)) return match;
      
      // Skip common English words and articles to avoid false positives
      const commonWords = ['a', 'i', 'A', 'I'];
      if (commonWords.includes(letter) && !letterSubscript) return match;
      
      if (letterSubscript) {
        const subScript = letterSubscript.split('').map((char: string) => subscripts[char] || char).join('');
        return `<strong><em>${letter}</em></strong>${subScript}`;
      }
      return `<strong><em>${letter}</em></strong>`;
    });
    
    return formatted;
  }

  /**
   * Process mixed content (text with embedded math)
   */
  processMixedContent(text: string): string {
    if (!text) return '';
    
    // Handle inline math: \( ... \)
    let processed = text.replace(/\\\(([^)]*)\\\)/g, (match, mathContent) => {
      return this.cleanLatexToPlainText(mathContent);
    });
    
    // Handle display math: \[ ... \]
    processed = processed.replace(/\\\[([^\]]*)\\\]/g, (match, mathContent) => {
      return this.cleanLatexToPlainText(mathContent);
    });
    
    // Handle remaining LaTeX commands in the text
    if (this.containsLatex(processed)) {
      processed = this.cleanLatexToPlainText(processed);
    }
    
    // Apply enhanced math formatting to non-LaTeX text
    return this.formatMathInText(processed);
  }

  /**
   * Auto-detect and render LaTeX content
   */
  autoRender(text: string): string {
    if (!text) return '';
    
    // Check if text contains LaTeX and process accordingly
    if (this.containsLatex(text)) {
      return this.processMixedContent(text);
    }
    
    // Apply enhanced math formatting even for non-LaTeX text
    return this.formatMathInText(text);
  }
}

export const mathRenderer = new MathRenderer();