import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Trash2, Plus, Settings as SettingsIcon, Clock, Activity, PlayCircle, CheckCircle, XCircle, Layout, Database } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import type { User } from "@shared/schema";

interface SettingsResponse {
  key: string;
  value: string[];
}

interface OCRSchedulerStatus {
  success: boolean;
  stats: {
    totalProcessed: number;
    successCount: number;
    failureCount: number;
    startTime: number;
    endTime?: number;
    isProcessing?: boolean;
    intervalMinutes?: number;
    nextRunTime?: number | null;
  };
  interval: number;
  isRunning: boolean;
}

interface AdminTab {
  id: string;
  label: string;
  description: string;
  essential: boolean; // 필수 탭은 비활성화 불가
}

const ALL_ADMIN_TABS: AdminTab[] = [
  { id: "errors", label: "오류 목록", description: "접수된 오류 목록 조회 및 관리", essential: true },
  { id: "analytics", label: "분석", description: "오류 통계 및 트렌드 분석", essential: false },
  { id: "image-search", label: "이미지 검색", description: "AI 기반 이미지 유사도 검색", essential: false },
  { id: "knowledge-base", label: "지식베이스", description: "RAG 기반 지식 관리 시스템", essential: false },
  { id: "audit-logs", label: "감사 로그", description: "시스템 활동 기록", essential: false },
  { id: "reports", label: "보고서", description: "주간/월간/분기 보고서 생성", essential: false },
  { id: "changes", label: "변경 관리", description: "시스템 변경 요청 및 추적", essential: false },
  { id: "assets", label: "자산 관리", description: "IT 자산 인벤토리 관리", essential: false },
  { id: "problems", label: "문제 관리", description: "근본 원인 분석 및 문제 해결", essential: false },
  { id: "ai-solutions", label: "AI 솔루션", description: "AI 기반 해결책 제안", essential: false },
  { id: "integrations", label: "외부 연동", description: "외부 시스템 통합", essential: false },
  { id: "settings", label: "시스템 설정", description: "부서/시스템 관리", essential: true },
  { id: "user-management", label: "사용자 관리", description: "사용자 계정 관리", essential: false },
  { id: "ai-models", label: "AI 모델 관리", description: "AI 모델 상태 및 재초기화", essential: false },
];

export default function SystemSettings() {
  const { toast } = useToast();
  const [newDepartment, setNewDepartment] = useState("");
  const [newSystem, setNewSystem] = useState("");
  const [enabledTabs, setEnabledTabs] = useState<string[]>(ALL_ADMIN_TABS.map(t => t.id));

  // 현재 사용자 정보 가져오기
  const { data: currentUser } = useQuery<User>({
    queryKey: ['/api/auth/user'],
    retry: false,
  });

  const { data: departments, isLoading: loadingDepartments } = useQuery<SettingsResponse>({
    queryKey: ['/api/settings/departments'],
    staleTime: 0, // 항상 최신 데이터 가져오기
    refetchOnMount: 'always', // 컴포넌트 마운트 시 항상 리페치
  });

  const { data: systems, isLoading: loadingSystems } = useQuery<SettingsResponse>({
    queryKey: ['/api/settings/systems'],
    staleTime: 0, // 항상 최신 데이터 가져오기
    refetchOnMount: 'always', // 컴포넌트 마운트 시 항상 리페치
  });

  // admin/manager 모두 enabledAdminTabs 설정 조회 가능 (UI는 admin만 표시)
  const { data: enabledTabsData, isLoading: loadingTabs } = useQuery<SettingsResponse>({
    queryKey: ['/api/settings/enabledAdminTabs'],
    staleTime: 0,
    refetchOnMount: 'always',
  });

  // enabledTabsData가 로드되면 상태 업데이트
  useEffect(() => {
    if (enabledTabsData?.value && Array.isArray(enabledTabsData.value)) {
      setEnabledTabs(enabledTabsData.value);
    }
  }, [enabledTabsData]);

  const updateDepartmentsMutation = useMutation({
    mutationFn: async (value: string[]) => {
      return await apiRequest('/api/settings/departments', 'PUT', { value });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['/api/settings/departments'] });
      await queryClient.refetchQueries({ queryKey: ['/api/settings/departments'] });
      toast({
        title: "성공",
        description: "부서 목록이 업데이트되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "부서 목록 업데이트에 실패했습니다.",
      });
    },
  });

  const updateSystemsMutation = useMutation({
    mutationFn: async (value: string[]) => {
      return await apiRequest('/api/settings/systems', 'PUT', { value });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['/api/settings/systems'] });
      await queryClient.refetchQueries({ queryKey: ['/api/settings/systems'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      toast({
        title: "성공",
        description: "시스템 목록이 업데이트되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "시스템 목록 업데이트에 실패했습니다.",
      });
    },
  });

  const handleAddDepartment = () => {
    if (!newDepartment.trim()) {
      toast({
        variant: "destructive",
        title: "오류",
        description: "부서명을 입력해주세요.",
      });
      return;
    }

    const currentDepartments = departments?.value || [];
    if (currentDepartments.includes(newDepartment.trim())) {
      toast({
        variant: "destructive",
        title: "오류",
        description: "이미 존재하는 부서입니다.",
      });
      return;
    }

    updateDepartmentsMutation.mutate([...currentDepartments, newDepartment.trim()]);
    setNewDepartment("");
  };

  const handleRemoveDepartment = (dept: string) => {
    const currentDepartments = departments?.value || [];
    updateDepartmentsMutation.mutate(currentDepartments.filter(d => d !== dept));
  };

  const handleAddSystem = () => {
    if (!newSystem.trim()) {
      toast({
        variant: "destructive",
        title: "오류",
        description: "시스템명을 입력해주세요.",
      });
      return;
    }

    const currentSystems = systems?.value || [];
    if (currentSystems.includes(newSystem.trim())) {
      toast({
        variant: "destructive",
        title: "오류",
        description: "이미 존재하는 시스템입니다.",
      });
      return;
    }

    updateSystemsMutation.mutate([...currentSystems, newSystem.trim()]);
    setNewSystem("");
  };

  const handleRemoveSystem = (sys: string) => {
    const currentSystems = systems?.value || [];
    updateSystemsMutation.mutate(currentSystems.filter(s => s !== sys));
  };

  // Admin 탭 활성화 mutation
  const updateEnabledTabsMutation = useMutation({
    mutationFn: async (value: string[]) => {
      return await apiRequest('/api/settings/enabledAdminTabs', 'PUT', { value });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['/api/settings/enabledAdminTabs'] });
      await queryClient.refetchQueries({ queryKey: ['/api/settings/enabledAdminTabs'] });
      toast({
        title: "성공",
        description: "Admin 탭 설정이 업데이트되었습니다. 페이지를 새로고침하면 변경사항이 적용됩니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "Admin 탭 설정 업데이트에 실패했습니다.",
      });
    },
  });

  const handleToggleTab = (tabId: string, enabled: boolean) => {
    const tab = ALL_ADMIN_TABS.find(t => t.id === tabId);
    if (tab?.essential && !enabled) {
      toast({
        variant: "destructive",
        title: "필수 탭",
        description: `"${tab.label}" 탭은 필수 탭이므로 비활성화할 수 없습니다.`,
      });
      return;
    }

    let newEnabledTabs: string[];
    if (enabled) {
      newEnabledTabs = [...enabledTabs, tabId];
    } else {
      newEnabledTabs = enabledTabs.filter(id => id !== tabId);
    }
    
    setEnabledTabs(newEnabledTabs);
    updateEnabledTabsMutation.mutate(newEnabledTabs);
  };

  if (loadingDepartments || loadingSystems) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <SettingsIcon className="w-6 h-6 text-blue-500" />
        <h2 className="text-2xl font-bold">시스템 설정</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>부서 관리</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-department">새 부서 추가</Label>
              <div className="flex gap-2">
                <Input
                  id="new-department"
                  data-testid="input-new-department"
                  value={newDepartment}
                  onChange={(e) => setNewDepartment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleAddDepartment();
                    }
                  }}
                  placeholder="부서명 입력 후 엔터..."
                />
                <Button
                  data-testid="button-add-department"
                  onClick={handleAddDepartment}
                  disabled={updateDepartmentsMutation.isPending}
                >
                  {updateDepartmentsMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>현재 부서 목록 ({departments?.value.length || 0}개)</Label>
              <div className="flex flex-wrap gap-2 max-h-[300px] overflow-y-auto p-2 border rounded-md">
                {departments?.value.map((dept, idx) => (
                  <Badge
                    key={idx}
                    variant="secondary"
                    className="flex items-center gap-2"
                    data-testid={`badge-department-${idx}`}
                  >
                    {dept}
                    <button
                      data-testid={`button-remove-department-${idx}`}
                      onClick={() => handleRemoveDepartment(dept)}
                      className="hover:text-red-500"
                      disabled={updateDepartmentsMutation.isPending}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
                {departments?.value.length === 0 && (
                  <p className="text-sm text-gray-500">등록된 부서가 없습니다.</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>시스템 관리</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-system">새 시스템 추가</Label>
              <div className="flex gap-2">
                <Input
                  id="new-system"
                  data-testid="input-new-system"
                  value={newSystem}
                  onChange={(e) => setNewSystem(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleAddSystem();
                    }
                  }}
                  placeholder="시스템명 입력 후 엔터..."
                />
                <Button
                  data-testid="button-add-system"
                  onClick={handleAddSystem}
                  disabled={updateSystemsMutation.isPending}
                >
                  {updateSystemsMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>현재 시스템 목록 ({systems?.value.length || 0}개)</Label>
              <div className="flex flex-wrap gap-2 max-h-[300px] overflow-y-auto p-2 border rounded-md">
                {systems?.value.map((sys, idx) => (
                  <Badge
                    key={idx}
                    variant="secondary"
                    className="flex items-center gap-2"
                    data-testid={`badge-system-${idx}`}
                  >
                    {sys}
                    <button
                      data-testid={`button-remove-system-${idx}`}
                      onClick={() => handleRemoveSystem(sys)}
                      className="hover:text-red-500"
                      disabled={updateSystemsMutation.isPending}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
                {systems?.value.length === 0 && (
                  <p className="text-sm text-gray-500">등록된 시스템이 없습니다.</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
        <CardContent className="pt-6">
          <p className="text-sm text-blue-700 dark:text-blue-300">
            💡 <strong>안내:</strong> 부서와 시스템 목록은 오류 신고 시 선택할 수 있는 옵션으로 사용됩니다. 
            새로운 부서나 시스템이 추가되면 즉시 전체 시스템에 반영됩니다.
          </p>
        </CardContent>
      </Card>

      {/* Admin 탭 관리 - admin 전용 */}
      {currentUser?.role === 'admin' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layout className="w-5 h-5" />
              Admin 탭 관리 (슈퍼 관리자 전용)
            </CardTitle>
            <CardDescription>
              Admin 대시보드에서 표시할 탭을 선택하세요. 필수 탭은 비활성화할 수 없습니다.
              이 설정은 슈퍼 관리자(admin)에게만 적용되며, 일반 관리자(manager)는 고정된 메뉴를 사용합니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ALL_ADMIN_TABS.map((tab) => {
                const isEnabled = enabledTabs.includes(tab.id);
                return (
                  <div
                    key={tab.id}
                    className={`flex items-start justify-between p-4 border rounded-lg ${
                      isEnabled ? 'bg-white dark:bg-gray-800' : 'bg-gray-50 dark:bg-gray-900'
                    }`}
                    data-testid={`tab-config-${tab.id}`}
                  >
                    <div className="flex-1 mr-4">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">{tab.label}</h4>
                        {tab.essential && (
                          <Badge variant="outline" className="text-xs">필수</Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {tab.description}
                      </p>
                    </div>
                    <Switch
                      data-testid={`switch-tab-${tab.id}`}
                      checked={isEnabled}
                      onCheckedChange={(checked) => handleToggleTab(tab.id, checked)}
                      disabled={tab.essential || updateEnabledTabsMutation.isPending}
                    />
                  </div>
                );
              })}
            </div>

            {updateEnabledTabsMutation.isPending && (
              <div className="mt-4 flex items-center gap-2 text-sm text-blue-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>설정 저장 중...</span>
              </div>
            )}

            <div className="mt-4 bg-blue-50 dark:bg-blue-950 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-sm text-blue-700 dark:text-blue-300">
                💡 <strong>안내:</strong> 탭 활성화 설정을 변경한 후 페이지를 새로고침하면 변경사항이 적용됩니다.
                현재 활성화된 탭: <strong>{enabledTabs.length}</strong>개
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* OCR 스케줄러 설정 */}
      <OCRSchedulerSettings />

      {/* 임베딩 스케줄러 설정 */}
      <EmbeddingSchedulerSettings />
    </div>
  );
}

function EmbeddingSchedulerSettings() {
  const { toast } = useToast();
  const [embeddingInterval, setEmbeddingInterval] = useState<number>(30);

  // 임베딩 스케줄러 상태 조회
  const { data: schedulerStatus, isLoading, refetch } = useQuery<OCRSchedulerStatus>({
    queryKey: ['/api/embedding-scheduler/status'],
    refetchInterval: 30000, // 30초마다 자동 갱신
  });

  // 서버 응답과 상태 동기화
  useEffect(() => {
    if (schedulerStatus && typeof schedulerStatus.interval === 'number') {
      setEmbeddingInterval(schedulerStatus.interval);
    }
  }, [schedulerStatus?.interval]);

  // 간격 변경 mutation
  const updateIntervalMutation = useMutation({
    mutationFn: async (minutes: number) => {
      return await apiRequest('/api/embedding-scheduler/interval', 'PUT', { minutes });
    },
    onSuccess: async () => {
      const { data } = await refetch();
      if (data && typeof data.interval === 'number') {
        setEmbeddingInterval(data.interval);
      }
      toast({
        title: "성공",
        description: "임베딩 처리 간격이 업데이트되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "간격 업데이트에 실패했습니다.",
      });
    },
  });

  // 수동 실행 mutation
  const runNowMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/embedding-scheduler/run-now', 'POST', {});
    },
    onSuccess: () => {
      refetch();
      toast({
        title: "성공",
        description: "임베딩 배치 작업이 실행되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "배치 작업 실행에 실패했습니다.",
      });
    },
  });

  const handleIntervalChange = () => {
    if (embeddingInterval < 1 || embeddingInterval > 60) {
      toast({
        variant: "destructive",
        title: "오류",
        description: "간격은 1분에서 60분 사이여야 합니다.",
      });
      return;
    }
    updateIntervalMutation.mutate(embeddingInterval);
  };

  const handleRunNow = () => {
    runNowMutation.mutate();
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const stats = schedulerStatus?.stats;
  const currentInterval = schedulerStatus?.interval || 30;
  const successRate = stats && stats.totalProcessed > 0 
    ? ((stats.successCount / stats.totalProcessed) * 100).toFixed(1)
    : '0.0';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5 text-purple-500" />
              임베딩 배치 처리 설정
            </CardTitle>
            <CardDescription className="mt-1">
              지식베이스 문서 벡터화 자동 처리 간격 및 상태 모니터링
            </CardDescription>
          </div>
          <Badge variant={schedulerStatus?.isRunning ? "default" : "destructive"}>
            {schedulerStatus?.isRunning ? "실행 중" : "중지됨"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* 간격 조정 */}
        <div className="space-y-3">
          <Label htmlFor="embedding-interval">처리 간격 (분)</Label>
          <div className="flex gap-2">
            <Input
              id="embedding-interval"
              data-testid="input-embedding-interval"
              type="number"
              min={1}
              max={60}
              value={embeddingInterval}
              onChange={(e) => setEmbeddingInterval(parseInt(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleIntervalChange();
                }
              }}
              placeholder="1-60 사이 숫자"
              className="w-32"
            />
            <Button
              data-testid="button-update-embedding-interval"
              onClick={handleIntervalChange}
              disabled={updateIntervalMutation.isPending}
            >
              {updateIntervalMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              간격 변경
            </Button>
            <Button
              data-testid="button-run-embedding-now"
              onClick={handleRunNow}
              disabled={runNowMutation.isPending}
              variant="outline"
            >
              {runNowMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <PlayCircle className="w-4 h-4 mr-2" />
              )}
              즉시 실행
            </Button>
          </div>
          <p className="text-sm text-gray-500">
            현재 설정: <strong>{currentInterval}분</strong> 간격으로 자동 처리
          </p>
        </div>

        {/* 통계 */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Activity className="w-4 h-4" />
                <span>전체 처리</span>
              </div>
              <p className="text-2xl font-bold" data-testid="text-total-processed-embedding">
                {stats.totalProcessed}
              </p>
            </div>
            
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>성공</span>
              </div>
              <p className="text-2xl font-bold text-green-600" data-testid="text-success-count-embedding">
                {stats.successCount}
              </p>
            </div>
            
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <XCircle className="w-4 h-4 text-red-500" />
                <span>실패</span>
              </div>
              <p className="text-2xl font-bold text-red-600" data-testid="text-failure-count-embedding">
                {stats.failureCount}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">성공률</span>
                <span className="font-semibold">{successRate}%</span>
              </div>
              <Progress value={parseFloat(successRate)} className="h-2" />
            </div>

            {stats.isProcessing && (
              <div className="md:col-span-3 bg-purple-50 dark:bg-purple-950 p-3 rounded-lg border border-purple-200 dark:border-purple-800">
                <div className="flex items-center gap-2 text-sm text-purple-700 dark:text-purple-300">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>현재 배치 작업 실행 중...</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 안내 메시지 */}
        <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            💡 <strong>동작 원리:</strong> 지식베이스 문서 등록 시 파일은 즉시 저장되고, 벡터화 처리는 설정된 간격마다 자동으로 배치 처리됩니다. 
            이를 통해 등록 대기 시간을 단축하고 서버 리소스를 효율적으로 사용합니다.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function OCRSchedulerSettings() {
  const { toast } = useToast();
  const [ocrInterval, setOcrInterval] = useState<number>(10);

  // OCR 스케줄러 상태 조회
  const { data: schedulerStatus, isLoading, refetch } = useQuery<OCRSchedulerStatus>({
    queryKey: ['/api/ocr-scheduler/status'],
    refetchInterval: 30000, // 30초마다 자동 갱신
  });

  // 서버 응답과 상태 동기화
  useEffect(() => {
    if (schedulerStatus && typeof schedulerStatus.interval === 'number') {
      setOcrInterval(schedulerStatus.interval);
    }
  }, [schedulerStatus?.interval]);

  // 간격 변경 mutation
  const updateIntervalMutation = useMutation({
    mutationFn: async (minutes: number) => {
      return await apiRequest('/api/ocr-scheduler/interval', 'PUT', { minutes });
    },
    onSuccess: async () => {
      const { data } = await refetch();
      if (data && typeof data.interval === 'number') {
        setOcrInterval(data.interval);
      }
      toast({
        title: "성공",
        description: "OCR 처리 간격이 업데이트되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "간격 업데이트에 실패했습니다.",
      });
    },
  });

  // 수동 실행 mutation
  const runNowMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/ocr-scheduler/run-now', 'POST', {});
    },
    onSuccess: () => {
      refetch();
      toast({
        title: "성공",
        description: "OCR 배치 작업이 실행되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "배치 작업 실행에 실패했습니다.",
      });
    },
  });

  const handleIntervalChange = () => {
    if (ocrInterval < 1 || ocrInterval > 60) {
      toast({
        variant: "destructive",
        title: "오류",
        description: "간격은 1분에서 60분 사이여야 합니다.",
      });
      return;
    }
    updateIntervalMutation.mutate(ocrInterval);
  };

  const handleRunNow = () => {
    runNowMutation.mutate();
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const stats = schedulerStatus?.stats;
  const currentInterval = schedulerStatus?.interval || 10;
  const successRate = stats && stats.totalProcessed > 0 
    ? ((stats.successCount / stats.totalProcessed) * 100).toFixed(1)
    : '0.0';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-500" />
              OCR 배치 처리 설정
            </CardTitle>
            <CardDescription className="mt-1">
              이미지 OCR 자동 처리 간격 및 상태 모니터링
            </CardDescription>
          </div>
          <Badge variant={schedulerStatus?.isRunning ? "default" : "destructive"}>
            {schedulerStatus?.isRunning ? "실행 중" : "중지됨"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* 간격 조정 */}
        <div className="space-y-3">
          <Label htmlFor="ocr-interval">처리 간격 (분)</Label>
          <div className="flex gap-2">
            <Input
              id="ocr-interval"
              data-testid="input-ocr-interval"
              type="number"
              min={1}
              max={60}
              value={ocrInterval}
              onChange={(e) => setOcrInterval(parseInt(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleIntervalChange();
                }
              }}
              placeholder="1-60 사이 숫자"
              className="w-32"
            />
            <Button
              data-testid="button-update-interval"
              onClick={handleIntervalChange}
              disabled={updateIntervalMutation.isPending}
            >
              {updateIntervalMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              간격 변경
            </Button>
            <Button
              data-testid="button-run-now"
              onClick={handleRunNow}
              disabled={runNowMutation.isPending}
              variant="outline"
            >
              {runNowMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <PlayCircle className="w-4 h-4 mr-2" />
              )}
              즉시 실행
            </Button>
          </div>
          <p className="text-sm text-gray-500">
            현재 설정: <strong>{currentInterval}분</strong> 간격으로 자동 처리
          </p>
        </div>

        {/* 통계 */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Activity className="w-4 h-4" />
                <span>전체 처리</span>
              </div>
              <p className="text-2xl font-bold" data-testid="text-total-processed">
                {stats.totalProcessed}
              </p>
            </div>
            
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>성공</span>
              </div>
              <p className="text-2xl font-bold text-green-600" data-testid="text-success-count">
                {stats.successCount}
              </p>
            </div>
            
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <XCircle className="w-4 h-4 text-red-500" />
                <span>실패</span>
              </div>
              <p className="text-2xl font-bold text-red-600" data-testid="text-failure-count">
                {stats.failureCount}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">성공률</span>
                <span className="font-semibold">{successRate}%</span>
              </div>
              <Progress value={parseFloat(successRate)} className="h-2" />
            </div>

            {stats.isProcessing && (
              <div className="md:col-span-3 bg-blue-50 dark:bg-blue-950 p-3 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>현재 배치 작업 실행 중...</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 안내 메시지 */}
        <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            💡 <strong>동작 원리:</strong> 오류 접수 시 이미지는 즉시 저장되고, OCR 처리는 설정된 간격마다 자동으로 배치 처리됩니다. 
            이를 통해 사용자 대기 시간을 단축하고 서버 리소스를 효율적으로 사용합니다.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
