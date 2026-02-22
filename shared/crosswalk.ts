/**
 * SAT Question Crosswalk System
 * 
 * This module provides the mapping between diagnostic questions (levelTag 1-12) 
 * and daily drop questions (score_band 500-760) to unify skill tracking and 
 * enable seamless progression from diagnostic to targeted practice.
 */

// Master skill IDs for unified tracking across systems
export enum MasterSkillId {
  // Math - Heart of Algebra
  MATH_ALG_LINEAR_EQ_01 = "MATH_ALG_LINEAR_EQ_01",
  MATH_ALG_INEQ_01 = "MATH_ALG_INEQ_01", 
  MATH_ALG_SYSTEMS_01 = "MATH_ALG_SYSTEMS_01",
  MATH_ALG_EXPRESSIONS_01 = "MATH_ALG_EXPRESSIONS_01",
  
  // Math - Problem Solving & Data Analysis
  MATH_PSD_RATIO_PROP_01 = "MATH_PSD_RATIO_PROP_01",
  MATH_PSD_PERCENT_01 = "MATH_PSD_PERCENT_01",
  MATH_PSD_STATS_01 = "MATH_PSD_STATS_01",
  MATH_PSD_PROB_01 = "MATH_PSD_PROB_01",
  
  // Math - Passport to Advanced Math
  MATH_ADV_FUNC_01 = "MATH_ADV_FUNC_01",
  MATH_ADV_POLY_01 = "MATH_ADV_POLY_01",
  MATH_ADV_QUAD_01 = "MATH_ADV_QUAD_01",
  MATH_ADV_EXPON_01 = "MATH_ADV_EXPON_01",
  
  // Math - Geometry & Trigonometry
  MATH_GEO_TRI_01 = "MATH_GEO_TRI_01",
  MATH_GEO_CIRC_01 = "MATH_GEO_CIRC_01",
  MATH_GEO_3D_01 = "MATH_GEO_3D_01",
  MATH_GEO_TRIG_01 = "MATH_GEO_TRIG_01",
  
  // Reading - Information & Ideas
  READ_MAIN_IDEA_01 = "READ_MAIN_IDEA_01",
  READ_DETAIL_01 = "READ_DETAIL_01",
  READ_INFERENCE_01 = "READ_INFERENCE_01",
  READ_COMMAND_OF_EVID_01 = "READ_COMMAND_OF_EVID_01",
  READ_VOCAB_CONTEXT_01 = "READ_VOCAB_CONTEXT_01",
  
  // Reading - Rhetoric
  READ_AUTHOR_PURPOSE_01 = "READ_AUTHOR_PURPOSE_01",
  READ_WORD_CHOICE_01 = "READ_WORD_CHOICE_01",
  READ_TEXT_STRUCTURE_01 = "READ_TEXT_STRUCTURE_01",
  
  // Reading - Synthesis
  READ_DATA_GRAPH_01 = "READ_DATA_GRAPH_01",
  READ_COMPARE_TEXTS_01 = "READ_COMPARE_TEXTS_01",
  
  // Writing & Language - Standard English Conventions
  WRIT_GRAMMAR_01 = "WRIT_GRAMMAR_01",
  WRIT_PUNCT_01 = "WRIT_PUNCT_01",
  WRIT_SENTENCE_STRUCTURE_01 = "WRIT_SENTENCE_STRUCTURE_01",
  
  // Writing & Language - Expression of Ideas
  WRIT_ORG_01 = "WRIT_ORG_01",
  WRIT_TRANSITIONS_01 = "WRIT_TRANSITIONS_01",
  WRIT_STYLE_01 = "WRIT_STYLE_01",
  
  // Writing & Language - Command of Evidence
  WRIT_ADD_DEL_REV_01 = "WRIT_ADD_DEL_REV_01",
  WRIT_SUPPORTING_EVID_01 = "WRIT_SUPPORTING_EVID_01",
}

// SAT score bands used in daily drop system
export type ScoreBand = "500-539" | "540-579" | "580-619" | "620-659" | "660-699" | "700-739" | "740-760";

// Diagnostic skill mapping structure
export interface DiagnosticSkillMapping {
  masterSkillId: MasterSkillId;
  diagnosticDomain: string;
  diagnosticSubskill: string;
  dailyDropSlotKey: string;
  dailyDropLevel3: string;
}

// Crosswalk mapping table
export const SKILL_CROSSWALK: DiagnosticSkillMapping[] = [
  // Math - Heart of Algebra
  {
    masterSkillId: MasterSkillId.MATH_ALG_LINEAR_EQ_01,
    diagnosticDomain: "Heart of Algebra",
    diagnosticSubskill: "linear_equations",
    dailyDropSlotKey: "math_Math_Linear Equations",
    dailyDropLevel3: "Linear Equations"
  },
  {
    masterSkillId: MasterSkillId.MATH_ALG_INEQ_01,
    diagnosticDomain: "Heart of Algebra", 
    diagnosticSubskill: "inequalities",
    dailyDropSlotKey: "math_Math_Inequalities",
    dailyDropLevel3: "Inequalities"
  },
  {
    masterSkillId: MasterSkillId.MATH_ALG_SYSTEMS_01,
    diagnosticDomain: "Heart of Algebra",
    diagnosticSubskill: "systems_of_equations", 
    dailyDropSlotKey: "math_Math_Systems of Equations",
    dailyDropLevel3: "Systems of Equations"
  },
  {
    masterSkillId: MasterSkillId.MATH_ALG_EXPRESSIONS_01,
    diagnosticDomain: "Heart of Algebra",
    diagnosticSubskill: "algebraic_expressions",
    dailyDropSlotKey: "math_Math_Algebraic Expressions", 
    dailyDropLevel3: "Algebraic Expressions"
  },
  
  // Math - Problem Solving & Data Analysis
  {
    masterSkillId: MasterSkillId.MATH_PSD_RATIO_PROP_01,
    diagnosticDomain: "Problem Solving and Data Analysis",
    diagnosticSubskill: "ratios_proportions",
    dailyDropSlotKey: "math_Math_Ratios and Proportions",
    dailyDropLevel3: "Ratios and Proportions"
  },
  {
    masterSkillId: MasterSkillId.MATH_PSD_PERCENT_01,
    diagnosticDomain: "Problem Solving and Data Analysis",
    diagnosticSubskill: "percentages",
    dailyDropSlotKey: "math_Math_Percent and Units",
    dailyDropLevel3: "Percent and Units"
  },
  {
    masterSkillId: MasterSkillId.MATH_PSD_STATS_01,
    diagnosticDomain: "Problem Solving and Data Analysis", 
    diagnosticSubskill: "statistics",
    dailyDropSlotKey: "math_Math_Statistics",
    dailyDropLevel3: "Statistics"
  },
  {
    masterSkillId: MasterSkillId.MATH_PSD_PROB_01,
    diagnosticDomain: "Problem Solving and Data Analysis",
    diagnosticSubskill: "probability",
    dailyDropSlotKey: "math_Math_Probability", 
    dailyDropLevel3: "Probability"
  },
  
  // Additional mappings would continue for all other skills...
  // Note: This is a partial implementation focusing on the skills currently being generated
];

/**
 * Converts diagnostic levelTag + levelConfidence to daily drop score band
 */
export function diagnosticLevelToScoreBand(
  levelTag: number,
  levelConfidence?: number
): ScoreBand {
  // Base mapping from diagnostic level to score band
  let scoreBand: ScoreBand;
  
  if (levelTag <= 2) {
    scoreBand = "500-539";
  } else if (levelTag <= 4) {
    scoreBand = "540-579";
  } else if (levelTag <= 6) {
    scoreBand = "580-619";
  } else if (levelTag <= 8) {
    scoreBand = "620-659";
  } else if (levelTag <= 10) {
    scoreBand = "660-699";
  } else if (levelTag === 11) {
    scoreBand = "700-739";
  } else {
    scoreBand = "740-760";
  }
  
  // Apply confidence adjustments if provided
  if (levelConfidence !== undefined) {
    const scoreBands: ScoreBand[] = ["500-539", "540-579", "580-619", "620-659", "660-699", "700-739", "740-760"];
    const currentIndex = scoreBands.indexOf(scoreBand);
    
    // If high confidence on even level, bump up one band
    if (levelTag % 2 === 0 && levelConfidence >= 0.75 && currentIndex < scoreBands.length - 1) {
      scoreBand = scoreBands[currentIndex + 1];
    }
    
    // If low confidence on odd level, drop one band
    if (levelTag % 2 === 1 && levelConfidence <= 0.25 && currentIndex > 0) {
      scoreBand = scoreBands[currentIndex - 1];
    }
  }
  
  return scoreBand;
}

/**
 * Converts daily drop score band to diagnostic level range
 */
export function scoreBandToDiagnosticLevel(scoreBand: ScoreBand): { minLevel: number, maxLevel: number } {
  switch (scoreBand) {
    case "500-539": return { minLevel: 1, maxLevel: 2 };
    case "540-579": return { minLevel: 3, maxLevel: 4 };
    case "580-619": return { minLevel: 5, maxLevel: 6 };
    case "620-659": return { minLevel: 7, maxLevel: 8 };
    case "660-699": return { minLevel: 9, maxLevel: 10 };
    case "700-739": return { minLevel: 11, maxLevel: 11 };
    case "740-760": return { minLevel: 12, maxLevel: 12 };
  }
}

/**
 * Finds master skill ID from diagnostic domain/subskill
 */
export function findMasterSkillByDiagnostic(domain: string, subskill: string): MasterSkillId | null {
  const mapping = SKILL_CROSSWALK.find(
    m => m.diagnosticDomain === domain && m.diagnosticSubskill === subskill
  );
  return mapping?.masterSkillId || null;
}

/**
 * Finds master skill ID from daily drop slot key
 */
export function findMasterSkillByDailyDrop(slotKey: string): MasterSkillId | null {
  // Extract base slot key without score band
  const baseSlotKey = slotKey.split('_').slice(0, -1).join('_');
  
  const mapping = SKILL_CROSSWALK.find(
    m => m.dailyDropSlotKey === baseSlotKey
  );
  return mapping?.masterSkillId || null;
}

/**
 * Gets daily drop slot key for a skill at specific score band
 */
export function getDailyDropSlotKey(masterSkillId: MasterSkillId, scoreBand: ScoreBand): string {
  const mapping = SKILL_CROSSWALK.find(m => m.masterSkillId === masterSkillId);
  if (!mapping) {
    throw new Error(`No mapping found for master skill ID: ${masterSkillId}`);
  }
  
  return `${mapping.dailyDropSlotKey}_${scoreBand}`;
}

/**
 * Gets recommended daily drop practice based on diagnostic results
 */
export interface DiagnosticResult {
  domain: string;
  subskill: string;
  levelTag: number;
  levelConfidence?: number;
  performance: 'developing' | 'average' | 'strong';
}

export interface DailyDropRecommendation {
  masterSkillId: MasterSkillId;
  slotKey: string;
  scoreBand: ScoreBand;
  priority: 'high' | 'medium' | 'low';
  reason: string;
}

export function generateDailyDropRecommendations(
  diagnosticResults: DiagnosticResult[]
): DailyDropRecommendation[] {
  const recommendations: DailyDropRecommendation[] = [];
  
  for (const result of diagnosticResults) {
    const masterSkillId = findMasterSkillByDiagnostic(result.domain, result.subskill);
    if (!masterSkillId) continue;
    
    const scoreBand = diagnosticLevelToScoreBand(result.levelTag, result.levelConfidence);
    const slotKey = getDailyDropSlotKey(masterSkillId, scoreBand);
    
    // Determine priority based on performance
    let priority: 'high' | 'medium' | 'low';
    let reason: string;
    
    if (result.performance === 'developing') {
      priority = 'high';
      reason = `Growing skill in ${result.subskill} - focus practice needed`;
    } else if (result.performance === 'average') {
      priority = 'medium'; 
      reason = `Average performance in ${result.subskill} - regular practice recommended`;
    } else {
      priority = 'low';
      reason = `Strong performance in ${result.subskill} - maintenance practice`;
    }
    
    recommendations.push({
      masterSkillId,
      slotKey,
      scoreBand,
      priority,
      reason
    });
  }
  
  // Sort by priority (high first)
  return recommendations.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });
}