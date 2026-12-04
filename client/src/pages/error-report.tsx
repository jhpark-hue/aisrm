import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocation } from "wouter";
import { LogOut, CheckCircle, Clock, AlertCircle, FileText, Search, Image, List, BookOpen, GitBranch, BarChart3 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { User, Error as ErrorType } from "@shared/schema";
import { defectTypes, defectGrades } from "@shared/defect-data";
import Footer from "@/components/Footer";
import ImageSearch from "@/components/ImageSearch";
import KnowledgeBase from "@/components/KnowledgeBase";
import Reports from "@/components/Reports";
import ChangeManagement from "@/components/ChangeManagement";
import { useState } from "react";

interface WeeklyReportError {
  id: number;
  title: string;
  createdAt: number;
  defectType: string;
  defectGrade: string;
  assignedTo: string | null;
  processingDays: number | null;
  status: string;
  content: string;
  system: string;
}

interface WeeklyReportData {
  weekStart: string;
  weekEnd: string;
  errors: WeeklyReportError[];
  total: number;
}

function WeeklyErrorReport() {
  const { data: reportData, isLoading } = useQuery<WeeklyReportData>({
    queryKey: ['/api/errors/weekly-report'],
  });

  const getDefectTypeName = (id: string) => {
    const defectType = defectTypes.find(type => type.id === id);
    return defectType?.name || id;
  };

  const getDefectGradeName = (id: string) => {
    const defectGrade = defectGrades.find(grade => grade.id === id);
    return defectGrade?.name || id;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>주간 오류 리포트</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">로딩 중...</div>
        </CardContent>
      </Card>
    );
  }

  if (!reportData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>주간 오류 리포트</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">데이터를 불러올 수 없습니다.</div>
        </CardContent>
      </Card>
    );
  }

  const weekStartDate = new Date(reportData.weekStart).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const weekEndDate = new Date(reportData.weekEnd).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>주간 오류 리포트</CardTitle>
        <p className="text-sm text-gray-600 mt-2">
          기간: {weekStartDate} ~ {weekEndDate} (총 {reportData.total}건)
        </p>
      </CardHeader>
      <CardContent>
        {reportData.errors.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            이번 주에 접수된 오류가 없습니다.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">접수일자</TableHead>
                  <TableHead>제목</TableHead>
                  <TableHead className="w-[120px]">결함유형</TableHead>
                  <TableHead className="w-[100px]">결함등급</TableHead>
                  <TableHead className="w-[100px]">담당자</TableHead>
                  <TableHead className="w-[80px]">처리기간</TableHead>
                  <TableHead className="w-[80px]">상태</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportData.errors.map((error) => (
                  <TableRow key={error.id} data-testid={`weekly-report-row-${error.id}`}>
                    <TableCell className="text-sm">{formatDate(error.createdAt)}</TableCell>
                    <TableCell className="text-sm font-medium">{error.title}</TableCell>
                    <TableCell className="text-sm">{getDefectTypeName(error.defectType)}</TableCell>
                    <TableCell className="text-sm">{getDefectGradeName(error.defectGrade)}</TableCell>
                    <TableCell className="text-sm">{error.assignedTo || '-'}</TableCell>
                    <TableCell className="text-sm">
                      {error.processingDays !== null ? `${error.processingDays}일` : '-'}
                    </TableCell>
                    <TableCell className="text-sm">
                      <Badge className={
                        error.status === '완료' ? 'bg-green-100 text-green-800' :
                        error.status === '처리' ? 'bg-purple-100 text-purple-800' :
                        error.status === '접수' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }>
                        {error.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function ErrorReport() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  
  const { data: user } = useQuery<User>({
    queryKey: ["/api/auth/user"],
  });

  const { data: errorData, isLoading } = useQuery<{ errors: ErrorType[], total: number }>({
    queryKey: ["/api/errors", search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      params.append('page', '1');
      params.append('limit', '1000');
      return apiRequest(`/api/errors?${params.toString()}`);
    },
  });

  const { data: weeklyStats } = useQuery<{
    received: number;
    inProgress: number;
    completed: number;
    completionRate: number;
    total: number;
  }>({
    queryKey: ['/api/stats/current-week'],
    queryFn: () => apiRequest('/api/stats/current-week'),
    refetchInterval: 30000,
  });

  const handleLogout = async () => {
    try {
      await apiRequest("/api/auth/logout", "POST");
      queryClient.clear();
      toast({
        title: "로그아웃",
        description: "로그아웃되었습니다.",
      });
      setLocation("/login");
    } catch (error) {
      console.error("로그아웃 오류:", error);
    }
  };

  // 백엔드에서 이미 사용자의 시스템에 맞게 필터링되어 옴
  const filteredErrors = errorData?.errors || [];

  const getDefectTypeName = (id: string) => {
    const defectType = defectTypes.find(type => type.id === id);
    return defectType?.name || id;
  };

  const getDefectGradeName = (id: string) => {
    const defectGrade = defectGrades.find(grade => grade.id === id);
    return defectGrade?.name || id;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "신청":
        return "bg-yellow-100 text-yellow-800";
      case "접수":
        return "bg-blue-100 text-blue-800";
      case "처리":
        return "bg-purple-100 text-purple-800";
      case "완료":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "완료":
        return <CheckCircle className="w-4 h-4" />;
      case "처리":
        return <Clock className="w-4 h-4" />;
      default:
        return <AlertCircle className="w-4 h-4" />;
    }
  };

  const calculateDDay = (expectedCompletionDate: number | null | undefined) => {
    if (!expectedCompletionDate) return null;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const targetDate = new Date(expectedCompletionDate * 1000);
    targetDate.setHours(0, 0, 0, 0);
    
    const diffTime = targetDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  };

  const getDDayDisplay = (dDay: number | null) => {
    if (dDay === null) return null;
    
    const isDDayOne = dDay === 1;
    const displayText = dDay === 0 ? "D-Day" : dDay > 0 ? `D-${dDay}` : `D+${Math.abs(dDay)}`;
    
    return (
      <span 
        className={`text-sm ${isDDayOne ? 'text-red-600 font-bold' : 'text-orange-600 font-medium'}`}
        data-testid="text-dday"
      >
        {displayText}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <FileText className="w-6 h-6 text-blue-600 mr-2" />
              <h1 className="text-lg sm:text-xl font-bold text-gray-900">
                {user?.system} - 접수된 오류 목록
              </h1>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">{user?.system || user?.username || "사용자"}</span>
              <Button variant="ghost" size="sm" onClick={handleLogout} data-testid="button-logout">
                <LogOut className="w-4 h-4 mr-2" />
                로그아웃
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
        {/* 금주 통계 탭 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="flex flex-col items-center justify-center p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="text-sm font-medium text-gray-700 mb-2">금주 접수 건수</div>
            <div className="text-2xl font-bold text-blue-600">{weeklyStats?.received || 0}건</div>
          </div>
          <div className="flex flex-col items-center justify-center p-4 bg-yellow-50 rounded-lg border border-yellow-200">
            <div className="text-sm font-medium text-gray-700 mb-2">금주 처리 중 건수</div>
            <div className="text-2xl font-bold text-yellow-600">{weeklyStats?.inProgress || 0}건</div>
          </div>
          <div className="flex flex-col items-center justify-center p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="text-sm font-medium text-gray-700 mb-2">금주 처리 완료 건수</div>
            <div className="text-2xl font-bold text-green-600">{weeklyStats?.completed || 0}건</div>
          </div>
          <div className="flex flex-col items-center justify-center p-4 bg-purple-50 rounded-lg border border-purple-200">
            <div className="text-sm font-medium text-gray-700 mb-2">처리율</div>
            <div className="text-2xl font-bold text-purple-600">{weeklyStats?.completionRate || 0}%</div>
          </div>
        </div>

        <Tabs defaultValue="errors" className="w-full">
          <TabsList className="mb-6 w-full flex justify-start h-auto gap-1 bg-transparent border-b border-gray-200 rounded-none p-0">
            <TabsTrigger 
              value="errors" 
              data-testid="tab-errors"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent"
            >
              <List className="w-4 h-4" />
              <span>오류 목록</span>
            </TabsTrigger>
            <TabsTrigger 
              value="weekly-report" 
              data-testid="tab-weekly-report"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent"
            >
              <BarChart3 className="w-4 h-4" />
              <span>오류 리포트</span>
            </TabsTrigger>
            <TabsTrigger 
              value="reports" 
              data-testid="tab-reports"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent"
            >
              <FileText className="w-4 h-4" />
              <span>보고서</span>
            </TabsTrigger>
            <TabsTrigger 
              value="change-management" 
              data-testid="tab-change-management"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent"
            >
              <GitBranch className="w-4 h-4" />
              <span>변경 요청</span>
            </TabsTrigger>
            <TabsTrigger 
              value="image-search" 
              data-testid="tab-image-search"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent"
            >
              <Image className="w-4 h-4" />
              <span>이미지 검색</span>
            </TabsTrigger>
            <TabsTrigger 
              value="knowledge-base" 
              data-testid="tab-knowledge-base"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent"
            >
              <BookOpen className="w-4 h-4" />
              <span>지식베이스</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="errors">
            {/* 검색 영역 */}
            <div className="bg-white p-3 rounded-lg border border-gray-200 mb-6">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700 whitespace-nowrap">통합 검색</label>
                <div className="relative flex-1">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="검색어 입력..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 text-sm"
                    data-testid="input-search"
                  />
                </div>
              </div>
            </div>

            {/* Error List */}
            <Card>
              <CardHeader>
                <CardTitle>오류 목록</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="text-center py-8 text-gray-500">로딩 중...</div>
                ) : filteredErrors.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    접수된 오류가 없습니다.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredErrors.map((error) => (
                      <div
                        key={error.id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
                        data-testid={`error-card-${error.id}`}
                        onClick={() => setLocation(`/error-edit/${error.id}`)}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2 flex-1">
                            <h3 className="font-semibold text-lg text-blue-600 hover:text-blue-800">{error.title}</h3>
                            {error.expectedCompletionDate && getDDayDisplay(calculateDDay(error.expectedCompletionDate))}
                          </div>
                          <Badge className={getStatusColor(error.status)}>
                            <span className="flex items-center gap-1">
                              {getStatusIcon(error.status)}
                              {error.status}
                            </span>
                          </Badge>
                        </div>
                        <p className="text-gray-600 text-sm mb-3">{error.content}</p>
                        <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                          <span>우선순위: <span className="font-medium">{error.priority}</span></span>
                          <span>시스템: <span className="font-medium">{error.system}</span></span>
                          {error.defectType && (
                            <span>결함유형: <span className="font-medium">{getDefectTypeName(error.defectType)}</span></span>
                          )}
                          {error.defectGrade && (
                            <span>결함등급: <span className="font-medium">{getDefectGradeName(error.defectGrade)}</span></span>
                          )}
                          {error.assignedTo && (
                            <span>담당자: <span className="font-medium">{error.assignedTo}</span></span>
                          )}
                          {error.createdAt && (
                            <span>접수일: <span className="font-medium">
                              {new Date(error.createdAt * 1000).toLocaleDateString('ko-KR')}
                            </span></span>
                          )}
                        </div>
                        {error.processingNote && (
                          <div className="mt-3 pt-3 border-t border-gray-200">
                            <p className="text-sm font-medium text-gray-700 mb-1">처리 내용:</p>
                            <p className="text-sm text-gray-600">{error.processingNote}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="weekly-report">
            <WeeklyErrorReport />
          </TabsContent>

          <TabsContent value="reports">
            <Reports />
          </TabsContent>

          <TabsContent value="change-management">
            <ChangeManagement />
          </TabsContent>

          <TabsContent value="image-search">
            <ImageSearch />
          </TabsContent>

          <TabsContent value="knowledge-base">
            <KnowledgeBase />
          </TabsContent>
        </Tabs>
      </div>

      <Footer />
    </div>
  );
}
