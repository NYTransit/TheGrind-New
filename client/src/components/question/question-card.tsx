import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Clock, Pause, Flag, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatPassageText, formatQuestionText, extractEmbeddedPassages, generatePassageLabel, validateUnderlineBoundaries } from "@/utils/text-formatting";
import { analyzeUnderlineBoundaries } from "@/utils/underlineValidator";
import { formatAllChoices } from "@/utils/choiceFormatter";
import { geometryRenderer } from "@/utils/geometryRenderer";
import DOMPurify from 'dompurify';

import { Separator } from "@/components/ui/separator";

interface QuestionCardProps {
  item: {
    id: string;
    stemHtml: string;
    stemTex?: string;
    choiceA: string;
    choiceB: string;
    choiceC: string;
    choiceD: string;
    expectedSeconds: number;
    calculatorAllowed: boolean;
  };
  passage?: {
    id: string;
    text: string;
    length_type: string;
  };
  track: "english" | "math";
  level: number;
  questionNumber: number;
  totalQuestions?: number;
  progressPercentage?: number; // For fuzzy progress bar
  onSubmit: (choice: string, seconds: number, pauseSeconds: number) => void;
  onPause?: () => void;
  onFlag?: () => void;
  onViewExplanation?: () => void;
  onSaveAndExit?: () => void;
  isSubmitted?: boolean;
  showExplanations?: boolean;
}

export default function QuestionCard({
  item,
  passage,
  track,
  level,
  questionNumber,
  totalQuestions,
  progressPercentage,
  onSubmit,
  onPause,
  onFlag,
  onViewExplanation,
  onSaveAndExit,
  isSubmitted = false,
  showExplanations = true,
}: QuestionCardProps) {
  const [selectedChoice, setSelectedChoice] = useState<string>("");
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [pauseTime, setPauseTime] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [underlineValidation, setUnderlineValidation] = useState<{
    isValid: boolean;
    warnings: string[];
    suggestions: string[];
  } | null>(null);

  // Reset selection when question changes to prevent highlighting from previous question
  useEffect(() => {
    setSelectedChoice("");
  }, [item.id]);

  useEffect(() => {
    if (isPaused || isSubmitted) return;
    
    const interval = setInterval(() => {
      setTimeElapsed(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isPaused, isSubmitted]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSubmit = () => {
    if (!selectedChoice) return;
    onSubmit(selectedChoice, timeElapsed, pauseTime);
  };

  const handlePause = () => {
    setIsPaused(true);
    setPauseTime(prev => prev + 1);
    onPause?.();
  };

  const getDifficultyColor = () => {
    if (level <= 4) return "text-green-600"; // Easy: Green
    if (level <= 8) return "text-amber-600"; // Medium: Amber
    return "text-red-600"; // Hard: Red
  };

  // Format all choices with LaTeX rendering
  const formattedChoices = formatAllChoices({
    a: item.choiceA,
    b: item.choiceB,
    c: item.choiceC,
    d: item.choiceD
  });
  
  const choices = [
    { value: "A", text: formattedChoices.a },
    { value: "B", text: formattedChoices.b },
    { value: "C", text: formattedChoices.c },
    { value: "D", text: formattedChoices.d },
  ];

  // Enforce single source of truth for passages
  // Rule 1: If passage prop exists, use it and clean any embedded content from stem
  // Rule 2: If no passage prop but embedded passages found, extract and use them
  // Rule 3: Never show both passage box and embedded passage content
  let displayPassage: { id: string; text: string; length_type: string } | undefined;
  let finalQuestionStem: string;
  
  // Debug logging for development
  if (process.env.NODE_ENV === 'development') {
    console.log('QuestionCard Debug - Passage prop:', passage ? 'exists' : 'null');
    console.log('QuestionCard Debug - StemHtml includes Passage:', item.stemHtml.includes('Passage'));
    console.log('QuestionCard Debug - StemHtml preview:', item.stemHtml.substring(0, 200));
  }
  
  if (passage && passage.text && passage.text.trim()) {
    // External passage provided - validate it's related to the question
    const passageContent = passage.text.toLowerCase();
    const questionContent = item.stemHtml.toLowerCase();
    
    // Check for obvious content mismatches and data integrity issues
    const hasEmbeddedDuplicateQuestion = passage.text.includes('Question:');
    const passageWordsCount = passageContent.split(/\s+/).length;
    
    // Extract key terms from the question for relevance checking
    const questionKeywords = questionContent
      .replace(/what\s+does\s+['"`]?(\w+)['"`]?\s+most\s+nearly\s+mean/i, '$1') // Extract word being defined
      .match(/\b\w{4,}\b/g) || []; // Get meaningful words (4+ chars)
    
    const isRelevant = questionKeywords.some(keyword => 
      passageContent.includes(keyword.toLowerCase())
    );
    
    // Skip passage if it has obvious data integrity issues
    if (hasEmbeddedDuplicateQuestion || !isRelevant || passageWordsCount < 20) {
      if (process.env.NODE_ENV === 'development') {
        console.log('QuestionCard Debug - Skipping problematic external passage:', {
          hasEmbeddedQuestion: hasEmbeddedDuplicateQuestion,
          isRelevant,
          wordCount: passageWordsCount,
          keywords: questionKeywords
        });
      }
      displayPassage = undefined;
      finalQuestionStem = item.stemHtml;
    } else {
      // External passage is valid - use it and strip any embedded passages from stem
      displayPassage = passage;
      
      // Remove embedded passage content from stem to prevent duplication
      const { questionOnly } = extractEmbeddedPassages(item.stemHtml);
      finalQuestionStem = questionOnly || item.stemHtml;
    }
    
    // Additional cleaning: remove "Read the following..." prefixes from stem
    finalQuestionStem = finalQuestionStem.replace(/^.*?read\s+the\s+following\s+(passage|sentence)[^:]*:?\s*/i, '');
    
  } else {
    // No external passage - check for embedded passages in stem
    const { passages: embeddedPassages, questionOnly } = extractEmbeddedPassages(item.stemHtml);
    
    if (process.env.NODE_ENV === 'development') {
      console.log('QuestionCard Debug - Extracted passages:', embeddedPassages ? 'found' : 'none');
      console.log('QuestionCard Debug - Question only:', questionOnly ? questionOnly.substring(0, 100) : 'none');
    }
    
    if (embeddedPassages && embeddedPassages.trim()) {
      // Additional validation: Check if this is a sentence analysis question with unrelated passage
      const questionHasQuotedSentence = (questionOnly || item.stemHtml).includes('"');
      const isWordChoiceQuestion = (questionOnly || item.stemHtml).toLowerCase().includes('word') && 
                                  ((questionOnly || item.stemHtml).toLowerCase().includes('tone') || 
                                   (questionOnly || item.stemHtml).toLowerCase().includes('describes') ||
                                   (questionOnly || item.stemHtml).toLowerCase().includes('best indicates'));
      
      if (questionHasQuotedSentence && isWordChoiceQuestion) {
        // Check if the quoted sentence appears in the passage
        const quotedSentence = (questionOnly || item.stemHtml).match(/"([^"]+)"/);
        if (quotedSentence && !embeddedPassages.includes(quotedSentence[1])) {
          // Quoted sentence not found in passage - this is a data mismatch, don't show passage
          if (process.env.NODE_ENV === 'development') {
            console.log('QuestionCard Debug - Data mismatch detected, skipping unrelated passage');
          }
          displayPassage = undefined;
          finalQuestionStem = item.stemHtml;
        } else {
          // Found embedded passages - extract them and clean the stem
          displayPassage = { 
            id: 'embedded', 
            text: embeddedPassages, 
            length_type: 'mixed' 
          };
          finalQuestionStem = questionOnly || item.stemHtml;
        }
      } else {
        // Found embedded passages - extract them and clean the stem
        displayPassage = { 
          id: 'embedded', 
          text: embeddedPassages, 
          length_type: 'mixed' 
        };
        finalQuestionStem = questionOnly || item.stemHtml;
      }
    } else {
      // No passages found - use stem as-is
      displayPassage = undefined;
      finalQuestionStem = item.stemHtml;
    }
  }

  // Check for coordinate geometry questions and generate SAT-style display
  const geometryData = geometryRenderer.renderSATQuestion(finalQuestionStem, questionNumber);
  const processedStemHtml = geometryData.hasGeometry ? geometryData.formattedStem : finalQuestionStem;
  
  // Validate underline boundaries for grammar questions
  useEffect(() => {
    if (track === "english" && processedStemHtml.includes('_')) {
      const answerChoices = [item.choiceA, item.choiceB, item.choiceC, item.choiceD];
      const validation = validateUnderlineBoundaries(processedStemHtml, answerChoices);
      setUnderlineValidation(validation);
      
      // Development-only underline validation warnings
      if (process.env.NODE_ENV === 'development' && !validation.isValid) {
        console.warn('🔧 Underline Boundary Issue Detected:', {
          questionId: item.id,
          warnings: validation.warnings,
          suggestions: validation.suggestions
        });
      }
    }
  }, [processedStemHtml, item.choiceA, item.choiceB, item.choiceC, item.choiceD, track, item.id]);

  // Development logging removed for cleaner production logs

  return (
    // Background Screen (Outer Layer) - Slate gray (#1E293B) per spec
    <div className="min-h-screen bg-slate-800 flex items-center justify-center p-2 md:p-8"
         style={{ backgroundColor: "#1E293B" }}>
      
      {/* Question Card (Inner Layer) - White background (#FFFFFF) per spec */}
      <div 
        key={item.id} // Key ensures component re-mounts on question change, preventing stale state
        className="w-full max-w-2xl bg-white rounded-2xl flex flex-col min-h-[400px] max-h-[90vh] overflow-hidden"
        style={{ 
          backgroundColor: "#FFFFFF",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)" // Soft drop shadow per spec
        }}>
        
        {/* Header Section */}
        <div className="px-6 py-4 border-b" style={{ borderColor: "#E5E7EB" }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <span className="text-blue-600 font-bold text-sm" data-testid="text-question-number">
                    {questionNumber}
                  </span>
                </div>
                <div>
                  <h2 className="font-semibold text-gray-900" style={{ fontSize: '13px' }}>
                    {track === "english" ? "English" : "Math"} {totalQuestions ? "Baseline" : "Question"}
                  </h2>
                  <div className="flex items-center space-x-3">
                    {/* Hide level display for baseline assessments to maintain test integrity */}
                    {!totalQuestions && (
                      <span className={`font-medium ${getDifficultyColor()}`} style={{ fontSize: '12px' }}>
                        Level {level}
                      </span>
                    )}
                    {track === "math" && !item.calculatorAllowed && (
                      <Badge variant="outline" style={{ fontSize: '11px' }}>
                        No Calculator
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </div>
            
            {/* Timer */}
            <div className="flex items-center space-x-2">
              <Clock className="text-gray-400" size={16} />
              <span className="font-mono text-gray-600" style={{ fontSize: '12px' }} data-testid="text-timer">
                {formatTime(timeElapsed)}
              </span>
            </div>
          </div>
          
          {/* Fuzzy Progress Bar */}
          {totalQuestions && (
            <div className="mt-3">
              <div className="w-full bg-gray-200 rounded-full h-1">
                <div 
                  className="bg-blue-600 h-1 rounded-full transition-all duration-500 ease-out"
                  style={{ 
                    width: `${progressPercentage !== undefined ? progressPercentage : (questionNumber / totalQuestions) * 100}%` 
                  }}
                  data-testid="progress-bar"
                />
              </div>
            </div>
          )}
        </div>

        {/* Content Area (Scrollable) */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="p-6 pb-2">
            
            {/* Coordinate Geometry Diagram (Math Questions Only) */}
            {geometryData.hasGeometry && geometryData.diagramSVG && (
              <div className="mb-6 text-center">
                <div 
                  className="inline-block bg-white border border-gray-200 rounded-lg p-4"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(geometryData.diagramSVG) }}
                  data-testid="geometry-diagram"
                />
                <div className="mt-2 text-sm text-gray-600 font-medium">
                  {geometryData.diagramLabel}
                </div>
              </div>
            )}
            
            {/* Passage Area (Reading Comprehension Only) */}
            {displayPassage && track === "english" && (
              <div className="mb-6">
                {/* Intelligent sentence vs passage label */}
                <div className="mb-3">
                  <span className="text-sm font-medium text-gray-600">
                    {generatePassageLabel(displayPassage.text, processedStemHtml)}
                  </span>
                </div>
                
                {/* Passage container with enhanced styling for readability */}
                <div className="rounded-lg p-6 border border-gray-200" style={{ backgroundColor: "#F8F9FA" }}>
                  <div className="max-h-64 overflow-y-auto">
                    <div 
                      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(formatPassageText(displayPassage.text)) }}
                      className="text-gray-700 leading-relaxed"
                      style={{ 
                        fontSize: '15px', 
                        lineHeight: '1.7',
                        maxWidth: '650px', // Restrict width for comfortable reading
                        margin: '0 auto', // Center the text
                        fontWeight: '400' // Regular weight to distinguish from question
                      }}
                      data-testid="text-passage-content"
                    />
                  </div>
                </div>
                
                {/* Enhanced visual separation before question */}
                <div className="mt-8 mb-6">
                  <div className="h-0.5 bg-gradient-to-r from-gray-300 to-gray-200 mb-5" />
                  <div className="text-sm font-bold text-gray-600 uppercase tracking-wide mb-3 flex items-center">
                    <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                    Question
                  </div>
                </div>
              </div>
            )}

            {/* Question Stem - Enhanced Typography */}
            <div className="mb-8">
              {/* Question instruction with stronger visual hierarchy */}
              <div 
                className="text-gray-900 font-bold leading-snug mb-4 p-4 bg-blue-50 border-l-4 border-blue-500 rounded-r-lg"
                style={{ 
                  fontSize: '17px',
                  letterSpacing: '0.01em'
                }}
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(formatQuestionText(processedStemHtml)) }}
                data-testid="text-question-stem"
              />
              
              {/* Underline Validation Warning (Development Only) */}
              {process.env.NODE_ENV === 'development' && underlineValidation && !underlineValidation.isValid && (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="text-sm font-medium text-amber-800 mb-1">
                    ⚠️ Underline Boundary Issue Detected
                  </div>
                  {underlineValidation.warnings.map((warning, index) => (
                    <div key={index} className="text-xs text-amber-700 mb-1">
                      • {warning}
                    </div>
                  ))}
                  {underlineValidation.suggestions.length > 0 && (
                    <div className="mt-2 text-xs text-amber-600">
                      <strong>Suggestions:</strong>
                      {underlineValidation.suggestions.map((suggestion, index) => (
                        <div key={index} className="ml-2">• {suggestion}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              
              {/* Visual separator before answer choices */}
              <div className="h-px bg-gray-200 mb-6"></div>
            </div>
            
            {/* Answer Choices - Improved List Format */}
            <div className="space-y-3 mb-3">
              {/* Answer choices header for clarity */}
              <div className="text-sm font-medium text-gray-600 uppercase tracking-wide mb-4">
                Answer Choices
              </div>
              
              {choices.map((choice) => (
                <label
                  key={choice.value}
                  className={`flex items-start space-x-4 p-4 border-2 rounded-xl cursor-pointer transition-all duration-200 ${
                    selectedChoice === choice.value
                      ? "border-blue-500 bg-blue-50 shadow-sm"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50 hover:shadow-sm"
                  }`}
                  data-testid={`choice-${choice.value}`}
                >
                  <input
                    type="radio"
                    name="answer"
                    value={choice.value}
                    checked={selectedChoice === choice.value}
                    onChange={(e) => setSelectedChoice(e.target.value)}
                    className="text-blue-600 focus:ring-blue-500 flex-shrink-0 mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-start">
                      <span className="font-bold text-gray-800 mr-3" style={{ fontSize: '15px' }}>
                        {choice.value}.
                      </span>
                      <div 
                        className="flex-1 text-gray-700 leading-relaxed" 
                        style={{ 
                          fontSize: '15px',
                          lineHeight: '1.5'
                        }}
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(choice.text) }}
                        data-testid={`choice-text-${choice.value}`}
                      />
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer / Actions (Sticky) */}
        <div className="border-t border-gray-200 bg-white px-6 py-4 rounded-b-2xl">
          {!isSubmitted ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Button
                  onClick={handlePause}
                  className="flex items-center space-x-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-full transition-all duration-200"
                  data-testid="button-pause"
                >
                  <Pause size={16} />
                  <span>Pause</span>
                </Button>
                
                {totalQuestions && (
                  <Button
                    onClick={onSaveAndExit}
                    variant="outline"
                    className="flex items-center space-x-2 border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-full transition-all duration-200"
                    data-testid="button-save-exit"
                  >
                    <span>Save & Exit</span>
                  </Button>
                )}
              </div>
              
              <Button
                onClick={handleSubmit}
                disabled={!selectedChoice}
                className="bg-blue-600 hover:bg-blue-700 text-white px-8"
                data-testid="button-submit"
              >
                Submit
              </Button>
            </div>
          ) : showExplanations ? (
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={onFlag}
                className="flex items-center space-x-2"
                data-testid="button-flag"
              >
                <Flag size={16} />
                <span>Flag for Review</span>
              </Button>
              
              <Button
                onClick={onViewExplanation}
                className="bg-blue-600 hover:bg-blue-700 text-white flex items-center space-x-2"
                data-testid="button-explanation"
              >
                <Eye size={16} />
                <span>View Explanation</span>
              </Button>
            </div>
          ) : (
            <div className="flex justify-center">
              <div className="text-gray-500 text-sm">
                Answer submitted - moving to next question...
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}