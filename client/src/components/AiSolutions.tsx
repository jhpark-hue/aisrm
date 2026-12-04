import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Brain, ThumbsUp, ThumbsDown, MinusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AiSolution } from "@shared/schema";

export default function AiSolutions() {
  const [selectedErrorId, setSelectedErrorId] = useState<string>("all");
  const [selectedProblemId, setSelectedProblemId] = useState<string>("all");
  const [feedbackDialogOpen, setFeedbackDialogOpen] = useState(false);
  const [selectedSolution, setSelectedSolution] = useState<AiSolution | null>(null);
  const [feedbackComment, setFeedbackComment] = useState("");
  const { toast } = useToast();

  const { data: solutions, isLoading } = useQuery<{ success: boolean; solutions: AiSolution[] }>({
    queryKey: ['/api/ai-solutions', selectedErrorId, selectedProblemId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedErrorId && selectedErrorId !== 'all') params.append('errorId', selectedErrorId);
      if (selectedProblemId && selectedProblemId !== 'all') params.append('problemId', selectedProblemId);
      params.append('limit', '50');
      
      const response = await apiRequest(`/api/ai-solutions?${params.toString()}`);
      return response;
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: async ({ solutionId, feedback, comment }: { solutionId: number; feedback: string; comment?: string }) => {
      return await apiRequest(`/api/ai-solutions/${solutionId}/feedback`, 'PATCH', { feedback, comment });
    },
    onSuccess: () => {
      toast({
        title: "피드백 제출 완료",
        description: "AI 솔루션에 대한 피드백이 제출되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/ai-solutions'] });
      setFeedbackDialogOpen(false);
      setFeedbackComment("");
      setSelectedSolution(null);
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "피드백 제출에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleFeedback = (solution: AiSolution, feedback: string) => {
    if (feedback === "helpful" || feedback === "not_helpful") {
      feedbackMutation.mutate({ solutionId: solution.id, feedback });
    } else {
      setSelectedSolution(solution);
      setFeedbackDialogOpen(true);
    }
  };

  const submitDetailedFeedback = (feedback: string) => {
    if (!selectedSolution) return;
    feedbackMutation.mutate({
      solutionId: selectedSolution.id,
      feedback,
      comment: feedbackComment,
    });
  };

  const getConfidenceBadge = (confidence: string) => {
    const value = parseFloat(confidence);
    if (value >= 0.8) return <Badge className="bg-green-100 text-green-800">높음 ({Math.round(value * 100)}%)</Badge>;
    if (value >= 0.5) return <Badge className="bg-yellow-100 text-yellow-800">보통 ({Math.round(value * 100)}%)</Badge>;
    return <Badge className="bg-red-100 text-red-800">낮음 ({Math.round(value * 100)}%)</Badge>;
  };

  const getBasedOnBadge = (basedOn: string) => {
    const labels: Record<string, { text: string; color: string }> = {
      "similar_cases": { text: "유사 사례", color: "bg-blue-100 text-blue-800" },
      "knowledge_base": { text: "지식베이스", color: "bg-purple-100 text-purple-800" },
      "ml_model": { text: "ML 모델", color: "bg-green-100 text-green-800" },
    };
    const info = labels[basedOn] || { text: basedOn, color: "" };
    return <Badge className={info.color}>{info.text}</Badge>;
  };

  const getFeedbackIcon = (feedback: string | null) => {
    if (feedback === "helpful") return <ThumbsUp className="w-4 h-4 text-green-600" />;
    if (feedback === "not_helpful") return <ThumbsDown className="w-4 h-4 text-red-600" />;
    if (feedback === "partially_helpful") return <MinusCircle className="w-4 h-4 text-yellow-600" />;
    return null;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            AI 해결책 제안 시스템
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-6">
            <div className="flex-1">
              <Label>인시던트 ID 필터</Label>
              <Select value={selectedErrorId} onValueChange={setSelectedErrorId}>
                <SelectTrigger data-testid="select-filter-error">
                  <SelectValue placeholder="전체 인시던트" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label>문제 ID 필터</Label>
              <Select value={selectedProblemId} onValueChange={setSelectedProblemId}>
                <SelectTrigger data-testid="select-filter-problem">
                  <SelectValue placeholder="전체 문제" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-gray-500">로딩 중...</div>
          ) : (
            <div className="space-y-4">
              {solutions?.solutions.length === 0 ? (
                <div className="bg-gradient-to-br from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-8">
                  <div className="text-center mb-6">
                    <Brain className="w-16 h-16 mx-auto mb-4 text-blue-500" />
                    <h3 className="text-xl font-semibold text-gray-800 mb-2">AI 솔루션 제안 시스템</h3>
                    <p className="text-gray-600">현재 생성된 AI 솔루션이 없습니다</p>
                  </div>
                  
                  <div className="bg-white rounded-lg p-6 space-y-4">
                    <h4 className="font-semibold text-gray-800 mb-3">AI 솔루션이 자동 생성되는 경우:</h4>
                    
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="bg-blue-100 rounded-full p-2 mt-1">
                          <span className="text-blue-600 font-bold text-sm">1</span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">유사한 오류 패턴 감지</p>
                          <p className="text-sm text-gray-600">과거 해결된 유사 사례를 기반으로 솔루션을 제안합니다</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start gap-3">
                        <div className="bg-purple-100 rounded-full p-2 mt-1">
                          <span className="text-purple-600 font-bold text-sm">2</span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">지식베이스 매칭</p>
                          <p className="text-sm text-gray-600">지식베이스의 문서와 매칭하여 관련 솔루션을 추천합니다</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start gap-3">
                        <div className="bg-green-100 rounded-full p-2 mt-1">
                          <span className="text-green-600 font-bold text-sm">3</span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">AI 모델 예측</p>
                          <p className="text-sm text-gray-600">머신러닝 모델이 오류 분석 후 최적의 해결 방법을 제시합니다</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-6 pt-4 border-t border-gray-200">
                      <p className="text-sm text-gray-600">
                        💡 <strong>시작하기:</strong> 오류를 접수하고 완료 처리하면, AI가 패턴을 학습하여 
                        향후 유사한 오류에 대한 솔루션을 자동으로 제안합니다.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                solutions?.solutions.map((solution) => (
                  <Card key={solution.id} className="border-l-4 border-l-blue-500" data-testid={`card-solution-${solution.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-lg">{solution.title}</h3>
                            {getFeedbackIcon(solution.feedback)}
                          </div>
                          <div className="flex items-center gap-2">
                            {getConfidenceBadge(solution.confidence)}
                            {getBasedOnBadge(solution.basedOn)}
                            {solution.errorId && <Badge variant="outline">인시던트 #{solution.errorId}</Badge>}
                            {solution.problemId && <Badge variant="outline">문제 #{solution.problemId}</Badge>}
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-medium mb-2">설명</h4>
                          <p className="text-gray-700 whitespace-pre-wrap">{solution.description}</p>
                        </div>

                        {solution.steps && (
                          <div>
                            <h4 className="font-medium mb-2">해결 단계</h4>
                            <div className="bg-gray-50 p-3 rounded-lg">
                              <pre className="text-sm whitespace-pre-wrap">{solution.steps}</pre>
                            </div>
                          </div>
                        )}

                        {solution.similarCaseIds && (
                          <div>
                            <h4 className="font-medium mb-2">유사 사례</h4>
                            <div className="flex gap-2 flex-wrap">
                              {JSON.parse(solution.similarCaseIds).map((caseId: number) => (
                                <Badge key={caseId} variant="outline">사례 #{caseId}</Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        {solution.feedback && solution.feedbackComment && (
                          <div>
                            <h4 className="font-medium mb-2">피드백 코멘트</h4>
                            <p className="text-gray-600 text-sm italic">{solution.feedbackComment}</p>
                          </div>
                        )}

                        {!solution.feedback && (
                          <div className="flex gap-2 pt-2 border-t">
                            <p className="text-sm text-gray-600 flex-1">이 솔루션이 도움이 되었나요?</p>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleFeedback(solution, "helpful")}
                              disabled={feedbackMutation.isPending}
                              data-testid={`button-helpful-${solution.id}`}
                            >
                              <ThumbsUp className="w-4 h-4 mr-1" />
                              도움됨
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleFeedback(solution, "partially_helpful")}
                              disabled={feedbackMutation.isPending}
                              data-testid={`button-partially-${solution.id}`}
                            >
                              <MinusCircle className="w-4 h-4 mr-1" />
                              부분적 도움
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleFeedback(solution, "not_helpful")}
                              disabled={feedbackMutation.isPending}
                              data-testid={`button-not-helpful-${solution.id}`}
                            >
                              <ThumbsDown className="w-4 h-4 mr-1" />
                              도움 안됨
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={feedbackDialogOpen} onOpenChange={setFeedbackDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>상세 피드백</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <Label htmlFor="feedback-comment">추가 의견 (선택사항)</Label>
              <Textarea
                id="feedback-comment"
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                placeholder="이 솔루션에 대한 추가 의견을 입력해주세요"
                rows={4}
                data-testid="textarea-feedback-comment"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFeedbackDialogOpen(false)} data-testid="button-cancel-feedback">
                취소
              </Button>
              <Button onClick={() => submitDetailedFeedback("partially_helpful")} disabled={feedbackMutation.isPending} data-testid="button-submit-feedback">
                {feedbackMutation.isPending ? "제출 중..." : "제출"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
