import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Edit, Trash2, Download, Search, Paperclip, X, RefreshCw } from "lucide-react";
import { isUnauthorizedError } from "@/lib/authUtils";
import { getApiUrl } from "@/config/api";
import type { Error, ErrorListResponse, User } from "@shared/schema";
import { defectTypes, defectGrades } from "@shared/defect-data";
import { useAuth } from "@/hooks/useAuth";

interface ErrorTableProps {
  defaultStatus?: string;
  hideStatusFilter?: boolean;
  showWeeklyStats?: boolean;
  multipleStatuses?: string[];
}

export default function ErrorTable({ defaultStatus, hideStatusFilter, showWeeklyStats, multipleStatuses }: ErrorTableProps = {}) {
  const [searchInput, setSearchInput] = useState(""); // 입력창 상태
  const [search, setSearch] = useState(""); // 실제 검색어 (엔터키로 실행)
  const [system, setSystem] = useState("전체");
  const [defectType, setDefectType] = useState("전체");
  const [defectGrade, setDefectGrade] = useState("전체");
  const [status, setStatus] = useState(defaultStatus || "신청");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedError, setSelectedError] = useState<Error | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  // 검색 실행 함수 (엔터키 또는 검색 버튼 클릭 시 호출)
  const handleSearch = () => {
    setSearch(searchInput);
  };

  // 검색 조건이나 페이지 크기가 변경되면 첫 페이지로 이동
  useEffect(() => {
    setPage(1);
  }, [search, system, defectType, defectGrade, status, pageSize]);

  // 페이지 변경 시 선택 초기화
  useEffect(() => {
    setSelectedIds(new Set());
  }, [page]);

  const { data: systemsData } = useQuery<{ key: string; value: string[] }>({
    queryKey: ['/api/settings/systems'],
    staleTime: 0, // 항상 최신 데이터 사용
    refetchOnMount: 'always', // 컴포넌트 마운트 시 항상 리페치
    refetchOnWindowFocus: true, // 윈도우 포커스 시 리페치
  });

  const { data: errorData, isLoading } = useQuery<ErrorListResponse>({
    queryKey: ['/api/errors', search, system, defectType, defectGrade, status, multipleStatuses, page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (system && system !== '전체') params.append('system', system);
      if (defectType && defectType !== '전체') params.append('defectType', defectType);
      if (defectGrade && defectGrade !== '전체') params.append('defectGrade', defectGrade);
      
      if (multipleStatuses && multipleStatuses.length > 0) {
        multipleStatuses.forEach(s => params.append('status', s));
      } else if (status && status !== '모든 상태') {
        params.append('status', status);
      }
      
      params.append('page', page.toString());
      params.append('limit', pageSize.toString());
      
      return apiRequest(`/api/errors?${params.toString()}`);
    },
    retry: false,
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
    enabled: showWeeklyStats === true,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await apiRequest(`/api/errors/${id}`, 'PATCH', { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/categories'] });
      toast({
        title: "상태 업데이트",
        description: "오류 상태가 성공적으로 업데이트되었습니다.",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다. 다시 로그인하겠습니다...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "오류",
        description: "상태 업데이트 중 문제가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const updateSystemMutation = useMutation({
    mutationFn: async ({ id, system }: { id: number; system: string }) => {
      await apiRequest(`/api/errors/${id}`, 'PATCH', { system });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/categories'] });
      toast({
        title: "시스템 업데이트",
        description: "시스템 분류가 성공적으로 업데이트되었습니다.",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다. 다시 로그인하겠습니다...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "오류",
        description: "시스템 업데이트 중 문제가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteErrorMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest(`/api/errors/${id}`, 'DELETE');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/errors'] });
      toast({
        title: "삭제 완료",
        description: "오류가 성공적으로 삭제되었습니다.",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다. 다시 로그인하겠습니다...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "오류",
        description: "삭제 중 문제가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const reprocessOcrMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/errors/${id}/reprocess-ocr`, 'POST', {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      toast({
        title: "OCR 재처리 완료",
        description: "이미지 OCR 재처리가 완료되었습니다.",
      });
    },
    onError: (error: any) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다. 다시 로그인하겠습니다...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "오류",
        description: error.message || "OCR 재처리 중 문제가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "긴급":
        return "bg-red-100 text-red-800";
      case "높음":
        return "bg-yellow-100 text-yellow-800";
      case "보통":
        return "bg-blue-100 text-blue-800";
      case "낮음":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const handleStatusChange = (errorId: number, newStatus: string) => {
    updateStatusMutation.mutate({ id: errorId, status: newStatus });
  };

  const handleSystemChange = (errorId: number, newSystem: string) => {
    updateSystemMutation.mutate({ id: errorId, system: newSystem });
  };

  const handleDelete = (errorId: number) => {
    if (confirm("정말로 이 오류를 삭제하시겠습니까?")) {
      deleteErrorMutation.mutate(errorId);
    }
  };

  const handleReprocessOcr = (errorId: number) => {
    if (confirm("이 오류의 이미지를 OCR 재처리하시겠습니까?")) {
      reprocessOcrMutation.mutate(errorId);
    }
  };

  const handleToggleSelect = (id: number) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleToggleSelectAll = () => {
    const errors = errorData?.errors || [];
    if (selectedIds.size === errors.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(errors.map(e => e.id)));
    }
  };

  const handleExport = async () => {
    try {
      const params = new URLSearchParams();
      
      // 선택된 항목이 있으면 해당 ID만 내보내기
      if (selectedIds.size > 0) {
        params.append('ids', Array.from(selectedIds).join(','));
      } else {
        // 선택된 항목이 없으면 현재 필터 조건으로 내보내기
        if (search) params.append('search', search);
        if (system && system !== '전체') params.append('system', system);
        if (defectType && defectType !== '전체') params.append('defectType', defectType);
        if (defectGrade && defectGrade !== '전체') params.append('defectGrade', defectGrade);
        if (status && status !== '신청') params.append('status', status);
      }
      
      const url = getApiUrl(`/api/errors/export?${params.toString()}`);
      
      // 토스트 알림
      toast({
        title: "내보내기 시작",
        description: selectedIds.size > 0 
          ? `선택된 ${selectedIds.size}개 항목을 내보내는 중...`
          : "CSV 파일을 생성하고 있습니다...",
      });
      
      // 파일 다운로드
      const response = await fetch(url, {
        method: 'GET',
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('CSV 다운로드 실패');
      }
      
      // Blob으로 변환
      const blob = await response.blob();
      
      // 파일명 추출 (Content-Disposition 헤더에서)
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = '오류목록.csv';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename\*=UTF-8''(.+)/);
        if (filenameMatch) {
          filename = decodeURIComponent(filenameMatch[1]);
        }
      }
      
      // 다운로드 링크 생성 및 클릭
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
      
      toast({
        title: "내보내기 완료",
        description: `${filename} 파일이 다운로드되었습니다.`,
      });
      
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('CSV 내보내기 오류:', error);
      }
      toast({
        title: "내보내기 실패",
        description: "CSV 파일 다운로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  const handleTitleClick = (error: Error) => {
    setSelectedError(error);
    setIsDialogOpen(true);
  };

  const formatSystemName = (system: string) => {
    switch(system) {
      case '역무지원': return '역무지원 시스템';
      case '안전관리': return '안전관리 시스템';
      case '시설물관리': return '시설물관리 시스템';
      default: return system;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>오류 처리 리스트</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-200 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const errors = errorData?.errors || [];
  const total = errorData?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-4">
      {/* 금주 통계 탭 */}
      {showWeeklyStats && (
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="grid grid-cols-4 gap-4">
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
        </div>
      )}

      {/* 검색 영역 */}
      <div className="bg-white p-3 rounded-lg border border-gray-200">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">통합 검색</label>
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
              <Input
                placeholder="검색어 입력 후 엔터..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSearch();
                  }
                }}
                className="pl-8 text-sm w-48"
                data-testid="input-search"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">시스템 선택</label>
            <Select value={system} onValueChange={setSystem}>
              <SelectTrigger className="w-32" data-testid="select-system-filter">
                <SelectValue placeholder="시스템" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="전체">전체</SelectItem>
                {systemsData?.value.map((sys, idx) => (
                  <SelectItem key={idx} value={sys}>{sys}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">결함 유형 선택</label>
            <Select value={defectType} onValueChange={setDefectType}>
              <SelectTrigger className="w-32" data-testid="select-defect-type-filter">
                <SelectValue placeholder="결함유형" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="전체">전체</SelectItem>
                {defectTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">결함 등급 선택</label>
            <Select value={defectGrade} onValueChange={setDefectGrade}>
              <SelectTrigger className="w-32" data-testid="select-defect-grade-filter">
                <SelectValue placeholder="결함등급" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="전체">전체</SelectItem>
                {defectGrades.map((grade) => (
                  <SelectItem key={grade.id} value={grade.id}>
                    {grade.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!hideStatusFilter && (
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 whitespace-nowrap">상태</label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-28" data-testid="select-status-filter">
                  <SelectValue placeholder="상태" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="신청">신청</SelectItem>
                  <SelectItem value="접수">접수</SelectItem>
                  <SelectItem value="처리중">처리중</SelectItem>
                  <SelectItem value="완료">완료</SelectItem>
                  <SelectItem value="보류">보류</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="ml-auto">
            <Button
              onClick={handleExport}
              variant="outline"
              size="sm"
              data-testid="button-export"
            >
              <Download className="w-4 h-4 mr-1" />
              {selectedIds.size > 0 ? `선택 항목 내보내기 (${selectedIds.size})` : "내보내기"}
            </Button>
          </div>
        </div>
      </div>

      {/* 오류 처리 리스트 테이블 */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>오류 처리 리스트</CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">목록 개수:</span>
              <Select value={pageSize.toString()} onValueChange={(value) => setPageSize(Number(value))}>
                <SelectTrigger className="w-24" data-testid="select-page-size">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10개</SelectItem>
                  <SelectItem value="20">20개</SelectItem>
                  <SelectItem value="30">30개</SelectItem>
                  <SelectItem value="40">40개</SelectItem>
                  <SelectItem value="50">50개</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={errors.length > 0 && selectedIds.size === errors.length}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 cursor-pointer"
                      data-testid="checkbox-select-all"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID
                  </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  제목
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  결함 유형
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  결함 등급
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  내용
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  첨부파일
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  접수일
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  작업
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {errors.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center">
                      <p className="text-lg font-medium">접수된 오류가 없습니다.</p>
                      <p className="text-sm">검색 조건을 변경하거나 새로운 오류를 신고해보세요.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                errors.map((error: Error) => {
                  // D+ 계산: 예상 완료일이 지났는지 확인
                  const now = Math.floor(Date.now() / 1000);
                  const isOverdue = error.expectedCompletionDate != null && error.expectedCompletionDate < now;
                  const overdueDays = isOverdue && error.expectedCompletionDate
                    ? Math.floor((now - error.expectedCompletionDate) / 86400) 
                    : 0;
                  
                  return (
                  <tr 
                    key={error.id} 
                    className={`hover:bg-gray-50 ${isOverdue ? 'border-2 border-red-500' : ''}`}
                    data-testid={`row-error-${error.id}`}
                  >
                    <td className="px-3 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(error.id)}
                        onChange={() => handleToggleSelect(error.id)}
                        className="w-4 h-4 cursor-pointer"
                        data-testid={`checkbox-select-${error.id}`}
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      #{error.id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleTitleClick(error)}
                        className="text-blue-600 hover:text-blue-800 hover:underline text-left"
                        data-testid={`button-title-${error.id}`}
                      >
                        {error.title}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {(() => {
                        const defectType = defectTypes.find(type => type.id === error.defectType);
                        return defectType ? defectType.name : error.defectType || '-';
                      })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {(() => {
                        const defectGrade = defectGrades.find(grade => grade.id === error.defectGrade);
                        return defectGrade ? defectGrade.name : error.defectGrade || '-';
                      })()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-xs">
                      <div className="truncate" title={error.content}>
                        {error.content || '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {(() => {
                        // attachments와 originalNames 파싱
                        let attachmentsList: string[] = [];
                        let originalNamesList: string[] = [];
                        
                        try {
                          if (typeof error.attachments === 'string' && error.attachments) {
                            attachmentsList = JSON.parse(error.attachments);
                          } else if (Array.isArray(error.attachments)) {
                            attachmentsList = error.attachments;
                          }
                        } catch (e) {
                          attachmentsList = [];
                        }

                        try {
                          if (typeof error.originalNames === 'string' && error.originalNames) {
                            originalNamesList = JSON.parse(error.originalNames);
                          } else if (Array.isArray(error.originalNames)) {
                            originalNamesList = error.originalNames;
                          }
                        } catch (e) {
                          originalNamesList = [];
                        }

                        return attachmentsList && attachmentsList.length > 0 ? (
                          <div className="flex items-center space-x-2">
                            <Paperclip className="w-4 h-4 text-gray-400" />
                            <div className="flex flex-col">
                              <span className="text-xs text-gray-600">
                                {attachmentsList.length}개 파일
                              </span>
                              <div className="space-y-1">
                                {attachmentsList.map((filename, index) => {
                                  const originalName = originalNamesList[index] || filename.split('/').pop() || filename;
                                  return (
                                    <a
                                      key={index}
                                      href={filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs text-blue-600 hover:text-blue-800 hover:underline block truncate max-w-32"
                                      title={originalName}
                                      data-testid={`link-attachment-${error.id}-${index}`}
                                    >
                                      {originalName}
                                    </a>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex items-center gap-2">
                        <span>
                          {error.createdAt ? new Date(error.createdAt * 1000).toLocaleString('ko-KR', {
                            year: 'numeric',
                            month: '2-digit', 
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Asia/Seoul'
                          }) : '-'}
                        </span>
                        {isOverdue && error.status !== '완료' && (
                          <Badge variant="destructive" className="text-xs font-bold">
                            D+{overdueDays}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          // 관리자는 접수 처리 페이지로, 일반 사용자는 수정 페이지로
                          if ((user as User)?.role === 'admin') {
                            setLocation(`/admin/process/${error.id}`);
                          } else {
                            setLocation(`/error-edit/${error.id}`);
                          }
                        }}
                        data-testid={`button-edit-${error.id}`}
                      >
                        <Edit className="w-4 h-4 text-green-600" />
                      </Button>
                      {(user as User)?.role === 'admin' && error.attachments && error.attachments.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleReprocessOcr(error.id)}
                          disabled={reprocessOcrMutation.isPending}
                          data-testid={`button-reprocess-ocr-${error.id}`}
                          title="이미지 OCR 재처리"
                        >
                          <RefreshCw className={`w-4 h-4 text-blue-600 ${reprocessOcrMutation.isPending ? 'animate-spin' : ''}`} />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(error.id)}
                        data-testid={`button-delete-${error.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </td>
                  </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 mt-4">
            <div className="flex-1 flex justify-between sm:hidden">
              <Button
                variant="outline"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                data-testid="button-prev-mobile"
              >
                이전
              </Button>
              <Button
                variant="outline"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                data-testid="button-next-mobile"
              >
                다음
              </Button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700" data-testid="text-pagination-info">
                  총 <span className="font-medium">{total}</span>건 중{" "}
                  <span className="font-medium">{(page - 1) * pageSize + 1}</span>-
                  <span className="font-medium">{Math.min(page * pageSize, total)}</span>건
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  <Button
                    variant="outline"
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="rounded-l-md"
                    data-testid="button-prev"
                  >
                    이전
                  </Button>
                  {[...Array(Math.min(5, totalPages))].map((_, i) => {
                    const pageNum = i + 1;
                    return (
                      <Button
                        key={pageNum}
                        variant={page === pageNum ? "default" : "outline"}
                        onClick={() => setPage(pageNum)}
                        className="rounded-none"
                        data-testid={`button-page-${pageNum}`}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                  <Button
                    variant="outline"
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                    className="rounded-r-md"
                    data-testid="button-next"
                  >
                    다음
                  </Button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </CardContent>

      {/* Error Detail Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>오류 상세 정보</span>
              <Badge className={getPriorityColor(selectedError?.priority || '')}>
                {selectedError?.priority}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          
          {selectedError && (
            <div className="space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">오류 ID</label>
                    <p className="text-sm text-gray-900">#{selectedError.id}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">제목</label>
                    <p className="text-sm text-gray-900 font-medium">{selectedError.title}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">시스템</label>
                    <p className="text-sm text-gray-900">{selectedError.system ? formatSystemName(selectedError.system) : '-'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">상태</label>
                    <Badge 
                      className={
                        selectedError.status === '완료' 
                          ? 'bg-green-100 text-green-800' 
                          : selectedError.status === '처리중' 
                          ? 'bg-yellow-100 text-yellow-800'
                          : selectedError.status === '보류'
                          ? 'bg-red-100 text-red-800' 
                          : 'bg-gray-100 text-gray-800'
                      }
                    >
                      {selectedError.status}
                    </Badge>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">신고일</label>
                    <p className="text-sm text-gray-900">
                      {selectedError.createdAt 
                        ? new Date(selectedError.createdAt * 1000).toLocaleString('ko-KR', {
                            year: 'numeric',
                            month: '2-digit', 
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Asia/Seoul'
                          })
                        : '-'
                      }
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">수정일</label>
                    <p className="text-sm text-gray-900">
                      {selectedError.updatedAt 
                        ? new Date(selectedError.updatedAt * 1000).toLocaleString('ko-KR', {
                            year: 'numeric',
                            month: '2-digit', 
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Asia/Seoul'
                          })
                        : '-'
                      }
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">브라우저</label>
                    <p className="text-sm text-gray-900">{selectedError.browser || '-'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">운영체제</label>
                    <p className="text-sm text-gray-900">{selectedError.os || '-'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">화면 해상도</label>
                    <p className="text-sm text-gray-900">{selectedError.screenResolution || '-'}</p>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div>
                <label className="text-sm font-medium text-gray-700">오류 내용</label>
                <div className="mt-2 p-4 bg-gray-50 rounded-lg border">
                  <p className="text-sm text-gray-900 whitespace-pre-wrap">{selectedError.content}</p>
                </div>
              </div>

              {/* Processing Note (작업 내용) */}
              {selectedError.processingNote && (
                <div>
                  <label className="text-sm font-medium text-gray-700">작업 내용</label>
                  <div className="mt-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="text-sm text-gray-900 whitespace-pre-wrap">{selectedError.processingNote}</p>
                  </div>
                </div>
              )}

              {/* Attachments */}
              {(() => {
                let attachmentsList: string[] = [];
                let originalNamesList: string[] = [];
                
                try {
                  if (typeof selectedError.attachments === 'string' && selectedError.attachments) {
                    attachmentsList = JSON.parse(selectedError.attachments);
                  } else if (Array.isArray(selectedError.attachments)) {
                    attachmentsList = selectedError.attachments;
                  }
                } catch (e) {
                  attachmentsList = [];
                }

                try {
                  if (typeof selectedError.originalNames === 'string' && selectedError.originalNames) {
                    originalNamesList = JSON.parse(selectedError.originalNames);
                  } else if (Array.isArray(selectedError.originalNames)) {
                    originalNamesList = selectedError.originalNames;
                  }
                } catch (e) {
                  originalNamesList = [];
                }

                return attachmentsList.length > 0 && (
                  <div>
                    <label className="text-sm font-medium text-gray-700 flex items-center">
                      <Paperclip className="w-4 h-4 mr-2" />
                      첨부파일 ({attachmentsList.length}개)
                    </label>
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {attachmentsList.map((filename: string, index: number) => {
                        const originalName = originalNamesList[index] || filename.split('/').pop() || filename;
                        return (
                          <div key={index} className="border rounded-lg p-3 bg-white">
                            <div className="flex items-center space-x-2">
                              <Paperclip className="w-4 h-4 text-gray-400 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm text-gray-900 truncate" title={originalName}>
                                  {originalName}
                                </p>
                                <a
                                  href={filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-blue-600 hover:text-blue-800 hover:underline"
                                  data-testid={`dialog-attachment-${selectedError.id}-${index}`}
                                >
                                  파일 열기
                                </a>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* KoCLIP 이미지 분석 통계 */}
              {selectedError.metadata && (
                <div className="space-y-4">
                  <h4 className="text-lg font-semibold text-gray-900">📊 KoCLIP 이미지 분석 통계</h4>
                  {(() => {
                    try {
                      const metadata = JSON.parse(selectedError.metadata);
                      return (
                        <div className="bg-blue-50 p-4 rounded-lg space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="text-sm font-medium text-gray-700">분석 모델</label>
                              <p className="text-sm text-gray-900">{metadata.modelVersion || 'KoCLIP-v1.0'}</p>
                            </div>
                            <div>
                              <label className="text-sm font-medium text-gray-700">신뢰도</label>
                              <p className="text-sm text-gray-900">
                                {metadata.confidence ? `${Math.round(metadata.confidence * 100)}%` : '-'}
                              </p>
                            </div>
                            <div>
                              <label className="text-sm font-medium text-gray-700">내용 감정</label>
                              <p className="text-sm text-gray-900">
                                {metadata.contentSentiment === 'negative' ? '😟 부정적' : 
                                 metadata.contentSentiment === 'positive' ? '😊 긍정적' : '😐 중성'}
                              </p>
                            </div>
                            <div>
                              <label className="text-sm font-medium text-gray-700">분석 시간</label>
                              <p className="text-sm text-gray-900">
                                {metadata.analysisTimestamp ? 
                                  new Date(metadata.analysisTimestamp).toLocaleString('ko-KR') : '-'}
                              </p>
                            </div>
                          </div>
                          
                          {metadata.contentKeywords && metadata.contentKeywords.length > 0 && (
                            <div>
                              <label className="text-sm font-medium text-gray-700 mb-2 block">핵심 키워드</label>
                              <div className="flex flex-wrap gap-1">
                                {metadata.contentKeywords.slice(0, 10).map((keyword: string, index: number) => (
                                  <span key={index} 
                                        className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                    {keyword}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {metadata.imageAnalysis && (
                            <div>
                              <label className="text-sm font-medium text-gray-700 mb-2 block">🖼️ 업무 프로세스 이미지 분석</label>
                              <div className="bg-white p-3 rounded border space-y-3">
                                {typeof metadata.imageAnalysis === 'object' ? (
                                  <>
                                    {metadata.imageAnalysis.processType && (
                                      <div>
                                        <span className="text-xs font-medium text-blue-600">업무 프로세스 유형:</span>
                                        <p className="text-sm text-gray-800 mt-1">{metadata.imageAnalysis.processType}</p>
                                      </div>
                                    )}
                                    {metadata.imageAnalysis.processStep && (
                                      <div>
                                        <span className="text-xs font-medium text-green-600">현재 단계:</span>
                                        <p className="text-sm text-gray-800 mt-1">{metadata.imageAnalysis.processStep}</p>
                                      </div>
                                    )}
                                    <div>
                                      <span className="text-xs font-medium text-gray-600">전체 설명:</span>
                                      <p className="text-sm text-gray-800 mt-1">{metadata.imageAnalysis.description}</p>
                                    </div>
                                    {metadata.imageAnalysis.workflowElements && metadata.imageAnalysis.workflowElements.length > 0 && (
                                      <div>
                                        <span className="text-xs font-medium text-purple-600">업무흐름 요소:</span>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {metadata.imageAnalysis.workflowElements.map((element: string, index: number) => (
                                            <span key={index} className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-purple-100 text-purple-800">
                                              {element}
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                    {metadata.imageAnalysis.businessImpact && (
                                      <div>
                                        <span className="text-xs font-medium text-orange-600">업무 영향도:</span>
                                        <p className="text-sm text-gray-800 mt-1">{metadata.imageAnalysis.businessImpact}</p>
                                      </div>
                                    )}
                                    {metadata.imageAnalysis.suggestedActions && metadata.imageAnalysis.suggestedActions.length > 0 && (
                                      <div>
                                        <span className="text-xs font-medium text-red-600">권장 조치사항:</span>
                                        <ul className="text-sm text-gray-800 mt-1 list-disc list-inside">
                                          {metadata.imageAnalysis.suggestedActions.map((action: string, index: number) => (
                                            <li key={index}>{action}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-sm text-gray-800">{metadata.imageAnalysis}</p>
                                )}
                              </div>
                            </div>
                          )}

                          {metadata.processingEffectiveness !== undefined && (
                            <div>
                              <label className="text-sm font-medium text-gray-700">처리 효과성</label>
                              <div className="flex items-center mt-1">
                                <div className="w-full bg-gray-200 rounded-full h-2 mr-2">
                                  <div 
                                    className="bg-green-500 h-2 rounded-full" 
                                    style={{width: `${metadata.processingEffectiveness * 100}%`}}
                                  ></div>
                                </div>
                                <span className="text-sm text-gray-600">
                                  {Math.round(metadata.processingEffectiveness * 100)}%
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    } catch (error) {
                      return (
                        <div className="bg-yellow-50 p-4 rounded-lg text-sm text-yellow-800">
                          ⚠️ 분석 데이터 파싱 중 오류가 발생했습니다.
                        </div>
                      );
                    }
                  })()}
                </div>
              )}
              
              {/* Action Buttons */}
              <div className="flex justify-between items-center pt-4 border-t">
                {/* 관리자 전용: 완료/반려 버튼 (처리중 상태일 때만 표시) */}
                <div className="flex space-x-3">
                  {(user as User)?.role === 'admin' && selectedError.status === '처리중' && (
                    <>
                      <Button
                        variant="default"
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => {
                          if (confirm("이 오류를 완료 처리하시겠습니까?")) {
                            handleStatusChange(selectedError.id, '완료');
                            setIsDialogOpen(false);
                          }
                        }}
                        data-testid={`button-dialog-complete-${selectedError.id}`}
                      >
                        완료
                      </Button>
                      <Button
                        variant="outline"
                        className="border-red-600 text-red-600 hover:bg-red-50"
                        onClick={() => {
                          if (confirm("이 오류를 반려하시겠습니까?")) {
                            handleStatusChange(selectedError.id, '보류');
                            setIsDialogOpen(false);
                          }
                        }}
                        data-testid={`button-dialog-reject-${selectedError.id}`}
                      >
                        반려
                      </Button>
                    </>
                  )}
                </div>
                
                {/* 일반 버튼 */}
                <div className="flex space-x-3">
                  <Button
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                    data-testid="button-dialog-close"
                  >
                    닫기
                  </Button>
                  {(user as User)?.role === 'admin' && (
                    <Button
                      variant="destructive"
                      onClick={() => {
                        handleDelete(selectedError.id);
                        setIsDialogOpen(false);
                      }}
                      data-testid={`button-dialog-delete-${selectedError.id}`}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      삭제
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      </Card>
    </div>
  );
}
