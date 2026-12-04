import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Line, Doughnut, Bar } from "react-chartjs-2";
import { 
  TrendingUp, Brain, Zap, Target, Loader2, Calendar, 
  AlertTriangle, Clock, FileText, PieChart 
} from "lucide-react";

interface AdvancedAnalyticsProps {
  weeklyStats: any[];
  categoryStats: any[];
  errorStats: any;
  basicStats: any;
  predictionsData: any;
  predictionChartData: any;
  selectedPeriod: string;
  setSelectedPeriod: (value: string) => void;
  analysisType: string;
  setAnalysisType: (value: string) => void;
  isGeneratingAnalysis: boolean;
  analysisResult: string;
  generateAIAnalysis: () => void;
  similarityTargetId: string;
  setSimilarityTargetId: (value: string) => void;
  similarityType: string;
  setSimilarityType: (value: string) => void;
  isSimilarityAnalyzing: boolean;
  similarityResults: any;
  analyzeSimilarity: () => void;
}

export default function AdvancedAnalytics({
  weeklyStats,
  categoryStats,
  errorStats,
  basicStats,
  predictionsData,
  predictionChartData,
  selectedPeriod,
  setSelectedPeriod,
  analysisType,
  setAnalysisType,
  isGeneratingAnalysis,
  analysisResult,
  generateAIAnalysis,
  similarityTargetId,
  setSimilarityTargetId,
  similarityType,
  setSimilarityType,
  isSimilarityAnalyzing,
  similarityResults,
  analyzeSimilarity
}: AdvancedAnalyticsProps) {
  
  const trendChartData = weeklyStats ? {
    labels: weeklyStats.map((stat: any) => stat.week),
    datasets: [
      {
        label: '오류 접수',
        data: weeklyStats.map((stat: any) => stat.errors),
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.1
      },
      {
        label: '해결 완료',
        data: weeklyStats.map((stat: any) => stat.resolved),
        borderColor: 'rgb(16, 185, 129)',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.1
      }
    ]
  } : null;
  
  const systemDistributionData = categoryStats ? {
    labels: categoryStats.map((stat: any) => stat.category),
    datasets: [{
      data: categoryStats.map((stat: any) => stat.count),
      backgroundColor: [
        'rgb(59, 130, 246)',
        'rgb(16, 185, 129)',
        'rgb(245, 158, 11)',
        'rgb(239, 68, 68)',
        'rgb(107, 114, 128)'
      ]
    }]
  } : null;

  return (
    <Tabs defaultValue="trends" className="space-y-6">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="trends">트렌드 분석</TabsTrigger>
        <TabsTrigger value="predictions">AI 예측 분석</TabsTrigger>
        <TabsTrigger value="insights">AI 인사이트 분석</TabsTrigger>
        <TabsTrigger value="similarity">유사도 분석</TabsTrigger>
      </TabsList>

      {/* 트렌드 분석 */}
      <TabsContent value="trends" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>오류 발생 및 해결 트렌드</CardTitle>
          </CardHeader>
          <CardContent>
            {trendChartData ? (
              <div className="h-80">
                <Line data={trendChartData} options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'top' as const } },
                  scales: {
                    y: { beginAtZero: true, grid: { color: 'rgba(0, 0, 0, 0.1)' } },
                    x: { grid: { color: 'rgba(0, 0, 0, 0.1)' } }
                  }
                }} />
              </div>
            ) : (
              <div className="flex items-center justify-center h-80 text-gray-500">
                데이터를 불러올 수 없습니다
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>시스템별 오류 분포</CardTitle>
            </CardHeader>
            <CardContent>
              {systemDistributionData ? (
                <div className="h-72">
                  <Doughnut data={systemDistributionData} options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { 
                        position: 'bottom' as const,
                        labels: { padding: 20, font: { size: 12 }, usePointStyle: true }
                      }
                    }
                  }} />
                </div>
              ) : (
                <div className="flex items-center justify-center h-72 text-gray-500">
                  데이터를 불러올 수 없습니다
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-green-500" />
                최근 주간 동향
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {weeklyStats?.slice(-3).map((stat: any, index: number) => (
                  <div key={index} className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800">
                    <div className="font-semibold text-lg">{stat.week}</div>
                    <div className="text-sm text-gray-600 mt-2">
                      <div>접수 {stat.errors}건 / 해결 {stat.resolved}건</div>
                    </div>
                  </div>
                )) || <div className="text-gray-500 text-center py-8">데이터 없음</div>}
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      {/* AI 예측 분석 */}
      <TabsContent value="predictions" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>AI 기반 오류 예측</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <Line data={predictionChartData} options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' as const } },
                scales: {
                  y: { beginAtZero: true, grid: { color: 'rgba(0, 0, 0, 0.1)' } },
                  x: { grid: { color: 'rgba(0, 0, 0, 0.1)' } }
                }
              }} />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>다음 주 예측</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600">
                {predictionsData?.nextWeekErrors || 22}건
              </div>
              <div className="text-sm text-gray-500 mt-2">
                위험도: <Badge variant={
                  (predictionsData?.riskLevel || 'medium') === 'high' ? 'destructive' :
                  (predictionsData?.riskLevel || 'medium') === 'medium' ? 'secondary' : 'outline'
                }>
                  {(predictionsData?.riskLevel || 'medium') === 'high' ? '높음' :
                   (predictionsData?.riskLevel || 'medium') === 'medium' ? '보통' : '낮음'}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>신뢰도</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">
                {predictionsData?.confidence || 78}%
              </div>
              <div className="text-sm text-gray-500 mt-2">AI 모델 정확도</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>추천 조치</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                {(predictionsData?.recommendations || [
                  "정기 점검 권장",
                  "사전 대비 필요"
                ]).slice(0, 2).map((rec: string, index: number) => (
                  <div key={index} className="bg-blue-50 p-2 rounded">
                    {rec}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      {/* AI 인사이트 분석 */}
      <TabsContent value="insights" className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-purple-600" />
                AI 분석 생성
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={analysisType} onValueChange={setAnalysisType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="trend">트렌드 분석</SelectItem>
                  <SelectItem value="pattern">패턴 분석</SelectItem>
                  <SelectItem value="anomaly">이상 감지</SelectItem>
                  <SelectItem value="root-cause">근본 원인 분석</SelectItem>
                </SelectContent>
              </Select>
              
              <Button 
                onClick={generateAIAnalysis}
                disabled={isGeneratingAnalysis}
                className="w-full"
              >
                {isGeneratingAnalysis ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    분석 생성 중...
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4 mr-2" />
                    AI 분석 시작
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-green-600" />
                분석 결과
              </CardTitle>
            </CardHeader>
            <CardContent>
              {analysisResult ? (
                <div className="bg-gray-50 p-4 rounded-lg min-h-[200px]">
                  <div className="prose prose-sm max-w-none">
                    {analysisResult.split('\n').map((line, index) => (
                      <p key={index} className="mb-2 text-sm text-gray-700">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-gray-500 text-center py-12 min-h-[200px] flex items-center justify-center">
                  <div>
                    <FileText className="h-12 w-12 mx-auto text-gray-300 mb-4" />
                    <p>AI 분석을 시작하면 결과가 여기에 표시됩니다.</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      {/* 유사도 분석 */}
      <TabsContent value="similarity" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-orange-600" />
              KoCLIP 유사도 분석
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="similarity-id">오류 ID</Label>
                <Input
                  id="similarity-id"
                  type="number"
                  value={similarityTargetId}
                  onChange={(e) => setSimilarityTargetId(e.target.value)}
                  placeholder="예: 7"
                />
              </div>
              <div>
                <Label htmlFor="similarity-type">분석 유형</Label>
                <Select value={similarityType} onValueChange={setSimilarityType}>
                  <SelectTrigger id="similarity-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="combined">통합 분석</SelectItem>
                    <SelectItem value="cosine">코사인 유사도</SelectItem>
                    <SelectItem value="bm25">BM25 스코어</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <Button 
              onClick={analyzeSimilarity}
              disabled={isSimilarityAnalyzing}
              className="w-full"
            >
              {isSimilarityAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  분석 중...
                </>
              ) : (
                <>
                  <Target className="h-4 w-4 mr-2" />
                  유사도 분석 시작
                </>
              )}
            </Button>

            {similarityResults && (
              <div className="mt-6 space-y-4">
                <h3 className="font-semibold text-lg">유사 오류 목록</h3>
                <div className="space-y-3">
                  {similarityResults.similarErrors?.slice(0, 5).map((error: any, index: number) => (
                    <div key={index} className="p-4 border rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">오류 #{error.id}</p>
                          <p className="text-sm text-gray-600 mt-1">{error.title}</p>
                        </div>
                        <Badge>
                          {Math.round(error.score * 100)}%
                        </Badge>
                      </div>
                    </div>
                  )) || <div className="text-gray-500 text-center py-8">유사 오류 없음</div>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
