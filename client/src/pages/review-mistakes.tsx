import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, BookOpen, Clock, Target } from "lucide-react";
import { useLocation } from "wouter";
import { cleanExplanationText } from "@/utils/text-formatting";

interface MistakeItem {
  id: string;
  userId: string;
  itemId: string;
  mode: string;
  track: string;
  servedLevel: number;
  startedAt: string;
  endedAt?: string;
  seconds?: number;
  choice?: string;
  correct: boolean;
  timingBucket?: string;
  item: {
    id: string;
    section: string;
    domain: string;
    subskill: string;
    levelTag: number;
    stemHtml: string;
    choiceA: string;
    choiceB: string;
    choiceC: string;
    choiceD: string;
    correctChoice: string;
    explanationHtml?: string;
  };
}

export default function ReviewMistakes() {
  const [, setLocation] = useLocation();

  const { data: mistakes = [], isLoading } = useQuery<MistakeItem[]>({
    queryKey: ['/api/recent-mistakes'],
    queryFn: async () => {
      const response = await fetch('/api/recent-mistakes?limit=5');
      if (!response.ok) throw new Error('Failed to fetch mistakes');
      return response.json();
    }
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTimingColor = (bucket?: string) => {
    switch (bucket) {
      case 'fast': return 'bg-green-500/20 text-green-400';
      case 'normal': return 'bg-blue-500/20 text-blue-400';
      case 'slow': return 'bg-yellow-500/20 text-yellow-400';
      case 'timeout': return 'bg-red-500/20 text-red-400';
      default: return 'bg-slate-500/20 text-slate-400';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header */}
        <div className="mb-8">
          <Button 
            variant="ghost" 
            onClick={() => setLocation("/progress")}
            className="mb-4 text-slate-400 hover:text-white"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Progress
          </Button>
          
          <div className="flex items-center gap-3 mb-2">
            <BookOpen className="h-8 w-8 text-blue-400" />
            <h1 className="text-3xl font-bold text-white">Review Your Mistakes</h1>
          </div>
          <p className="text-slate-400">
            Learn from your last 5 incorrect answers to improve your performance
          </p>
        </div>

        {mistakes.length === 0 ? (
          <Card className="bg-slate-800/50 border-slate-700">
            <CardContent className="p-8 text-center">
              <Target className="h-16 w-16 text-slate-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">No Recent Mistakes</h3>
              <p className="text-slate-400 mb-6">
                Great job! You haven't made any mistakes recently, or you haven't started practicing yet.
              </p>
              <Button 
                onClick={() => setLocation("/practice")}
                className="bg-blue-600 hover:bg-blue-700"
                data-testid="button-start-practice"
              >
                Start Practicing
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {mistakes.map((mistake, index) => (
              <Card key={mistake.id} className="bg-slate-800/50 border-slate-700">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg text-white">
                      Question #{index + 1}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="border-slate-600 text-slate-300">
                        {mistake.track === 'english' ? 'English' : 'Math'}
                      </Badge>
                      <Badge className="bg-slate-700 text-slate-300">
                        Level {mistake.item.levelTag}
                      </Badge>
                      {mistake.timingBucket && (
                        <Badge className={getTimingColor(mistake.timingBucket)}>
                          {mistake.timingBucket}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-slate-400">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(mistake.startedAt)}
                    </div>
                    <div>
                      {mistake.item.domain} • {mistake.item.subskill}
                    </div>
                    <div>
                      Mode: {mistake.mode}
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-6">
                  {/* Question Stem */}
                  <div>
                    <h4 className="font-medium text-white mb-2">Question:</h4>
                    <div 
                      className="text-slate-200 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: mistake.item.stemHtml }}
                      data-testid={`text-question-${index}`}
                    />
                  </div>

                  {/* Answer Choices */}
                  <div>
                    <h4 className="font-medium text-white mb-3">Answer Choices:</h4>
                    <div className="space-y-2">
                      {['A', 'B', 'C', 'D'].map((choice) => {
                        const rawChoiceText = mistake.item[`choice${choice}` as keyof typeof mistake.item] as string;
                        // Clean up choice text by removing any leading "A)", "B)", "C)", "D)" patterns
                        const choiceText = rawChoiceText.replace(/^[A-D]\)\s*/, '').trim();
                        const isCorrect = choice === mistake.item.correctChoice;
                        const isYourChoice = choice === mistake.choice;
                        
                        return (
                          <div 
                            key={choice}
                            className={`p-3 rounded-lg border ${
                              isCorrect 
                                ? 'border-green-500/50 bg-green-500/10' 
                                : isYourChoice 
                                ? 'border-red-500/50 bg-red-500/10'
                                : 'border-slate-600 bg-slate-700/30'
                            }`}
                            data-testid={`choice-${choice.toLowerCase()}-${index}`}
                          >
                            <div className="flex items-start gap-3">
                              <span className={`text-sm font-mono px-2 py-1 rounded ${
                                isCorrect 
                                  ? 'bg-green-500 text-white' 
                                  : isYourChoice 
                                  ? 'bg-red-500 text-white'
                                  : 'bg-slate-600 text-slate-200'
                              }`}>
                                {choice}
                              </span>
                              <span className="text-slate-200 flex-1">
                                {choiceText}
                              </span>
                              <div className="flex gap-2">
                                {isCorrect && (
                                  <Badge className="bg-green-500/20 text-green-400 text-xs">
                                    Correct
                                  </Badge>
                                )}
                                {isYourChoice && (
                                  <Badge className="bg-red-500/20 text-red-400 text-xs">
                                    Your Choice
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Explanation */}
                  {mistake.item.explanationHtml && (
                    <div>
                      <h4 className="font-medium text-white mb-2">Explanation:</h4>
                      <div 
                        className="text-slate-300 bg-slate-700/50 p-4 rounded-lg leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: cleanExplanationText(mistake.item.explanationHtml || '') }}
                        data-testid={`text-explanation-${index}`}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}