/**
 * Fuzzy Progress Bar Utilities
 * Implements randomized progress increments for engaging baseline experience
 */

interface FuzzyProgressState {
  currentPercentage: number;
  questionNumber: number;
  lastIncrement: number;
}

export class FuzzyProgressManager {
  private minIncrement = 3;
  private maxIncrement = 7;
  private earlyBoostMin = 6;
  private earlyBoostMax = 8;
  private finalSlowdownThreshold = 85;
  private finalSlowdownMin = 0.5;
  private finalSlowdownMax = 2;
  private earlyQuestions = 4;

  // Generate randomized progress increment following the fuzzy rules
  calculateNextIncrement(state: FuzzyProgressState): number {
    let increment: number;

    // Rule 4: Boost early momentum (first 3-4 questions)
    if (state.questionNumber <= this.earlyQuestions) {
      increment = this.randomBetween(this.earlyBoostMin, this.earlyBoostMax);
    }
    // Rule 3: Slow down at 85-90% threshold  
    else if (state.currentPercentage >= this.finalSlowdownThreshold) {
      increment = this.randomBetween(this.finalSlowdownMin, this.finalSlowdownMax);
    }
    // Rule 2: Normal randomized step sizes
    else {
      increment = this.randomBetween(this.minIncrement, this.maxIncrement);
    }

    // Rule 5: Never perfectly proportional - avoid same increment twice
    if (Math.abs(increment - state.lastIncrement) < 0.5) {
      // Adjust slightly up or down
      const adjustment = this.randomBetween(-1, 1);
      increment = Math.max(0.5, increment + adjustment);
    }

    // Rule 1: Always move forward, never backward
    increment = Math.max(0.5, increment);

    // Cap to prevent exceeding the final threshold too early
    if (state.currentPercentage + increment > this.finalSlowdownThreshold && 
        state.currentPercentage < this.finalSlowdownThreshold) {
      increment = this.finalSlowdownThreshold - state.currentPercentage;
    }

    return Math.round(increment * 10) / 10; // Round to 1 decimal place
  }

  // Update progress state with new increment
  updateProgress(state: FuzzyProgressState): FuzzyProgressState {
    const increment = this.calculateNextIncrement(state);
    const newPercentage = Math.min(90, state.currentPercentage + increment); // Cap at 90% before completion

    return {
      currentPercentage: newPercentage,
      questionNumber: state.questionNumber + 1,
      lastIncrement: increment
    };
  }

  // Rule 7: Special finish animation - jump to 100%
  completeProgress(): number {
    return 100;
  }

  // Reset progress for new session
  resetProgress(): FuzzyProgressState {
    return {
      currentPercentage: 0,
      questionNumber: 0,
      lastIncrement: 0
    };
  }

  // Initialize progress from existing question count (for resuming sessions)
  initializeFromQuestionCount(questionsAsked: number): FuzzyProgressState {
    if (questionsAsked <= 0) {
      return this.resetProgress();
    }

    // Simulate the progress that would have been made for the given question count
    let state = this.resetProgress();
    let cumulativePercentage = 0;
    let lastIncrement = 0;

    for (let i = 0; i < questionsAsked; i++) {
      const tempState = {
        currentPercentage: cumulativePercentage,
        questionNumber: i,
        lastIncrement: lastIncrement
      };
      
      const increment = this.calculateNextIncrement(tempState);
      cumulativePercentage = Math.min(90, cumulativePercentage + increment);
      lastIncrement = increment;
    }

    return {
      currentPercentage: cumulativePercentage,
      questionNumber: questionsAsked,
      lastIncrement: lastIncrement
    };
  }

  private randomBetween(min: number, max: number): number {
    return Math.random() * (max - min) + min;
  }

  // Get formatted display text following Rule 6: Hide total count
  getDisplayText(questionNumber: number): string {
    return `Question ${questionNumber}`;
  }
}

export const fuzzyProgressManager = new FuzzyProgressManager();