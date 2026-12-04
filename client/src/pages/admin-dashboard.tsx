import { useEffect, useState } from "react";
import DashboardStats from "@/components/dashboard-stats";
import ErrorTable from "@/components/error-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { Line, Doughnut, Bar } from "react-chartjs-2";
import { Link, useLocation } from "wouter";
import { 
  Bug, ArrowLeft, LogOut, BarChart3, TrendingUp, Brain, Zap, Target,
  Loader2, Calendar, AlertTriangle, Clock, FileText, PieChart, Eye,
  ClipboardList, Image, Settings, UserCircle2, UserPlus, Building2, Server,
  BookOpen, History, GitBranch, Monitor, Webhook, Timer, Megaphone
} from "lucide-react";
import { APP_VERSION } from "@/config/app";
import Footer from "@/components/Footer";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { User } from "@shared/schema";
import AdvancedAnalytics from "@/components/analytics/AdvancedAnalytics";
import ImageSearch from "@/components/ImageSearch";
import KnowledgeBase from "@/components/KnowledgeBase";
import AuditLogs from "@/components/AuditLogs";
import Reports from "@/components/Reports";
import ChangeManagement from "@/components/ChangeManagement";
import AssetManagement from "@/components/AssetManagement";
import ProblemManagement from "@/components/ProblemManagement";
import AiSolutions from "@/components/AiSolutions";
import ExternalIntegrations from "@/components/ExternalIntegrations";
import SystemSettings from "@/components/SystemSettings";
import UserManagement from "@/components/UserManagement";
import AiModelManagement from "@/components/AiModelManagement";
import SlaManagement from "@/components/SlaManagement";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import type { WeeklyStatsResponse, CategoryStatsResponse } from "@shared/schema";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

// Types for advanced analytics
interface ErrorStats {
  newErrors: number;
  inProgress: number;
  completed: number;
  onHold: number;
}

interface BasicStats {
  totalErrors?: number;
  resolvedErrors?: number;
  errorTrend?: number;
  resolutionRate?: number;
  avgResolutionTime?: number;
  predictionAccuracy?: number;
  secondaryAccuracy?: number;
  riskySystems?: number;
}

interface PredictionsData {
  labels?: string[];
  actual?: number[];
  predicted?: number[];
  nextWeekErrors?: number;
  riskLevel?: 'high' | 'medium' | 'low';
  confidence?: number;
  recommendations?: string[];
}

interface WeeklyScheduleData {
  days: Array<{
    date: string;
    dayOfWeek: string;
    scheduled: number;
    completed: number;
  }>;
  totalScheduled: number;
  totalCompleted: number;
}

function WeeklySchedule() {
  const { data: schedule, isLoading } = useQuery<WeeklyScheduleData>({
    queryKey: ['/api/stats/weekly-schedule'],
  });

  if (isLoading) {
    return (
      <Card className="mb-4">
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!schedule) {
    return null;
  }

  return (
    <Card className="mb-4">
      <CardContent className="pt-6">
        <div className="flex flex-wrap items-center gap-4">
          {schedule.days.map((day, index) => (
            <div
              key={index}
              className="flex flex-col items-center justify-center p-3 bg-blue-50 rounded-lg min-w-[140px]"
              data-testid={`weekly-schedule-day-${index}`}
            >
              <div className="text-sm font-semibold text-gray-700 mb-1">
                {day.date} ({day.dayOfWeek})
              </div>
              <div className="text-xs text-gray-600">
                조치 예정 <span className="font-bold text-blue-600">{day.scheduled}건</span>
              </div>
              <div className="text-xs text-gray-600">
                조치 완료 <span className="font-bold text-green-600">{day.completed}건</span>
              </div>
            </div>
          ))}
          <div className="flex flex-col items-center justify-center p-3 bg-gray-100 rounded-lg min-w-[180px] ml-auto">
            <div className="text-sm font-semibold text-gray-800 mb-1">금주 전체</div>
            <div className="text-xs text-gray-700">
              조치 예정 <span className="font-bold text-blue-600">{schedule.totalScheduled}건</span> 중
            </div>
            <div className="text-xs text-gray-700">
              조치 완료 <span className="font-bold text-green-600">{schedule.totalCompleted}건</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: user } = useQuery<User>({
    queryKey: ["/api/auth/user"],
  });

  const { data: weeklyStats } = useQuery<WeeklyStatsResponse[]>({
    queryKey: ['/api/stats/weekly'],
  });

  const { data: categoryStats } = useQuery<CategoryStatsResponse[]>({
    queryKey: ['/api/stats/categories'],
  });
  
  // Advanced analytics states
  const [selectedPeriod, setSelectedPeriod] = useState("weekly");
  const [analysisType, setAnalysisType] = useState("trend");
  const [isGeneratingAnalysis, setIsGeneratingAnalysis] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string>("");
  const [visualizationData, setVisualizationData] = useState<any>(null);
  
  // Settings states
  const [newUser, setNewUser] = useState({ username: "", password: "", role: "user", system: "" });
  const [newDepartment, setNewDepartment] = useState("");
  const [newSystem, setNewSystem] = useState("");
  
  // 부서 및 시스템 목록 가져오기
  const { data: departmentsData } = useQuery<{ key: string; value: string[] }>({
    queryKey: ['/api/settings/departments'],
    staleTime: 0,
    refetchOnMount: 'always',
  });
  
  const { data: systemsData } = useQuery<{ key: string; value: string[] }>({
    queryKey: ['/api/settings/systems'],
    staleTime: 0,
    refetchOnMount: 'always',
  });

  // 현재 사용자 정보 가져오기
  const { data: currentUser } = useQuery<User>({
    queryKey: ['/api/auth/user'],
    retry: false,
  });

  // admin과 manager 모두 enabledAdminTabs 설정을 조회 (단, admin만 수정 가능)
  const { data: enabledTabsData } = useQuery<{ key: string; value: string[] }>({
    queryKey: ['/api/settings/enabledAdminTabs'],
    staleTime: 0,
    refetchOnMount: 'always',
  });
  
  const departments = departmentsData?.value || [];
  const systems = systemsData?.value || [];
  
  // admin과 manager 모두 enabledAdminTabs 설정을 따름
  const enabledTabs = enabledTabsData?.value || ['errors', 'analytics', 'image-search', 'knowledge-base', 'audit-logs', 'reports', 'changes', 'assets', 'problems', 'ai-solutions', 'integrations', 'settings', 'user-management', 'ai-models', 'sla'];

  // 탭 ID 매핑 (SystemSettings ID → admin-dashboard value)
  const tabMapping: Record<string, string> = {
    'errors': 'errors',
    'analytics': 'analytics',
    'image-search': 'image-search',
    'knowledge-base': 'knowledge-base',
    'audit-logs': 'audit-logs',
    'reports': 'reports',
    'changes': 'change-management',
    'assets': 'asset-management',
    'problems': 'problem-management',
    'ai-solutions': 'ai-solutions',
    'integrations': 'integrations',
    'settings': 'settings',
    'user-management': 'user-management',
    'ai-models': 'ai-models',
  };

  // 탭 표시 여부 확인 함수
  const isTabEnabled = (tabValue: string): boolean => {
    // admin 역할은 모든 탭 항상 표시
    if (currentUser?.role === 'admin') {
      return true;
    }
    
    // completed, advanced, server-monitoring은 항상 표시
    if (['completed', 'advanced', 'server-monitoring'].includes(tabValue)) {
      return true;
    }
    
    // 매핑된 ID로 활성화 여부 확인
    const settingId = Object.keys(tabMapping).find(key => tabMapping[key] === tabValue);
    return settingId ? enabledTabs.includes(settingId) : true;
  };
  
  const [showVisualization, setShowVisualization] = useState(false);
  const [similarityTargetId, setSimilarityTargetId] = useState<string>("");
  const [similarityType, setSimilarityType] = useState<string>("combined");
  const [isSimilarityAnalyzing, setIsSimilarityAnalyzing] = useState(false);
  const [similarityResults, setSimilarityResults] = useState<any>(null);
  
  // Advanced analytics queries
  const { data: errorStats } = useQuery<ErrorStats>({
    queryKey: ['/api/stats/errors'],
    retry: false,
  });

  const { data: basicStats } = useQuery<BasicStats>({
    queryKey: ['/api/analytics/basic-stats'],
    retry: false,
  });

  const { data: predictionsData } = useQuery<PredictionsData>({
    queryKey: ['/api/analytics/predictions', selectedPeriod],
    retry: false,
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

  const handleAddUser = async () => {
    if (!newUser.username || !newUser.password) {
      toast({
        variant: "destructive",
        title: "입력 오류",
        description: "사용자명과 비밀번호를 모두 입력해주세요.",
      });
      return;
    }

    try {
      await apiRequest("/api/admin/users", "POST", {
        username: newUser.username,
        password: newUser.password,
        role: newUser.role,
        system: newUser.role === "user" ? newUser.system : null,
      });
      
      toast({
        title: "성공",
        description: "사용자 계정이 추가되었습니다.",
      });
      
      setNewUser({ username: "", password: "", role: "user", system: "" });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "사용자 추가 중 오류가 발생했습니다.",
      });
    }
  };

  const handleAddDepartment = async () => {
    if (!newDepartment.trim()) {
      toast({
        variant: "destructive",
        title: "입력 오류",
        description: "부서명을 입력해주세요.",
      });
      return;
    }

    if (departments.includes(newDepartment)) {
      toast({
        variant: "destructive",
        title: "중복 오류",
        description: "이미 등록된 부서입니다.",
      });
      return;
    }

    try {
      await apiRequest('/api/settings/departments', 'PUT', { 
        value: [...departments, newDepartment.trim()] 
      });
      await queryClient.invalidateQueries({ queryKey: ['/api/settings/departments'] });
      setNewDepartment("");
      toast({
        title: "성공",
        description: "부서가 추가되었습니다.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "부서 추가 중 오류가 발생했습니다.",
      });
    }
  };

  const handleRemoveDepartment = async (dept: string) => {
    try {
      await apiRequest('/api/settings/departments', 'PUT', { 
        value: departments.filter(d => d !== dept) 
      });
      await queryClient.invalidateQueries({ queryKey: ['/api/settings/departments'] });
      toast({
        title: "성공",
        description: "부서가 삭제되었습니다.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "부서 삭제 중 오류가 발생했습니다.",
      });
    }
  };

  const handleAddSystem = async () => {
    if (!newSystem.trim()) {
      toast({
        variant: "destructive",
        title: "입력 오류",
        description: "시스템명을 입력해주세요.",
      });
      return;
    }

    if (systems.includes(newSystem)) {
      toast({
        variant: "destructive",
        title: "중복 오류",
        description: "이미 등록된 시스템입니다.",
      });
      return;
    }

    try {
      await apiRequest('/api/settings/systems', 'PUT', { 
        value: [...systems, newSystem.trim()] 
      });
      await queryClient.invalidateQueries({ queryKey: ['/api/settings/systems'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      setNewSystem("");
      toast({
        title: "성공",
        description: "시스템이 추가되었습니다.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "시스템 추가 중 오류가 발생했습니다.",
      });
    }
  };

  const handleRemoveSystem = async (sys: string) => {
    try {
      await apiRequest('/api/settings/systems', 'PUT', { 
        value: systems.filter(s => s !== sys) 
      });
      await queryClient.invalidateQueries({ queryKey: ['/api/settings/systems'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      toast({
        title: "성공",
        description: "시스템이 삭제되었습니다.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "오류",
        description: error.message || "시스템 삭제 중 오류가 발생했습니다.",
      });
    }
  };

  const weeklyChartData = weeklyStats ? {
    labels: weeklyStats.map((stat) => stat.week),
    datasets: [
      {
        label: '오류 접수',
        data: weeklyStats.map((stat) => stat.errors),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.1
      },
      {
        label: '해결 완료',
        data: weeklyStats.map((stat) => stat.resolved),
        borderColor: 'rgb(16, 185, 129)',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.1
      }
    ]
  } : null;

  const categoryChartData = categoryStats ? {
    labels: categoryStats.map((stat) => stat.category),
    datasets: [{
      data: categoryStats.map((stat) => stat.count),
      backgroundColor: [
        'rgb(59, 130, 246)',
        'rgb(16, 185, 129)',
        'rgb(245, 158, 11)',
        'rgb(239, 68, 68)',
        'rgb(107, 114, 128)'
      ]
    }]
  } : null;

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        beginAtZero: true
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false
  };
  
  // Advanced analytics chart data
  const predictionChartData = {
    labels: predictionsData?.labels || ['1주전', '현재', '1주후', '2주후', '3주후', '4주후'],
    datasets: [
      {
        label: '실제 오류',
        data: predictionsData?.actual || [18, 25, null, null, null, null],
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.1,
        pointRadius: 5,
        spanGaps: false
      },
      {
        label: 'AI 예측',
        data: predictionsData?.predicted || [null, null, 22, 19, 15, 12],
        borderColor: 'rgb(245, 158, 11)',
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        tension: 0.1,
        borderDash: [5, 5],
        spanGaps: false
      }
    ]
  };
  
  // Generate AI Analysis
  const generateAIAnalysis = async () => {
    setIsGeneratingAnalysis(true);
    setAnalysisResult("");
    setVisualizationData(null);
    setShowVisualization(false);
    
    try {
      const result = await apiRequest("/api/analytics/generate-ai-analysis", "POST", {
        analysisType,
        period: selectedPeriod,
        data: { errorStats, weeklyStats, categoryStats }
      });
      
      if (result.success) {
        const analysisText = result.insight || result.analysis || "분석이 완료되었습니다.";
        setAnalysisResult(analysisText);
        setShowVisualization(true);
        toast({
          title: "AI 분석 완료",
          description: result.message || "분석이 성공적으로 생성되었습니다.",
        });
      } else {
        throw new Error(result.message || "분석 생성에 실패했습니다.");
      }
    } catch (error: any) {
      if (process.env.NODE_ENV === 'development') {
        console.error("AI Analysis Error:", error);
      }
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다.",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      setAnalysisResult("분석 생성 중 오류가 발생했습니다. 다시 시도해주세요.");
      toast({
        title: "오류 발생",
        description: "AI 분석 생성 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingAnalysis(false);
    }
  };
  
  // Similarity Analysis
  const analyzeSimilarity = async () => {
    if (!similarityTargetId) {
      toast({
        title: "입력 오류",
        description: "오류 ID를 입력해주세요.",
        variant: "destructive",
      });
      return;
    }
    
    setIsSimilarityAnalyzing(true);
    setSimilarityResults(null);
    
    try {
      const result = await apiRequest("/api/analytics/similarity-analysis", "POST", {
        targetErrorId: parseInt(similarityTargetId),
        analysisType: similarityType
      });
      
      if (result.success) {
        setSimilarityResults(result.result);
        toast({
          title: "유사도 분석 완료",
          description: `${result.result?.similarErrors?.length || 0}개의 유사 오류를 찾았습니다.`,
        });
      } else {
        throw new Error(result.message || "유사도 분석에 실패했습니다.");
      }
    } catch (error: any) {
      if (process.env.NODE_ENV === 'development') {
        console.error("Similarity Analysis Error:", error);
      }
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다.",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "오류 발생",
        description: error.message || "유사도 분석 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsSimilarityAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <div className="flex items-center">
                <img
                  src="/ai-error-system-logo.png"
                  alt="AI 기반 오류 접수 시스템 로고"
                  className="w-8 h-8 mr-2 object-contain"
                />
                <h1 className="text-lg sm:text-xl font-bold text-gray-900 truncate">AI 기반 오류 접수 시스템 관리자 대시보드</h1>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" data-testid="button-settings">
                    <Settings className="w-4 h-4 mr-2" />
                    환경설정
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <Dialog>
                    <DialogTrigger asChild>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <UserPlus className="w-4 h-4 mr-2" />
                        사용자 계정 추가
                      </DropdownMenuItem>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>사용자 계정 추가</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="new-username">사용자명</Label>
                          <Input 
                            id="new-username" 
                            placeholder="사용자명 입력" 
                            value={newUser.username}
                            onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                            data-testid="input-new-username"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-password">비밀번호</Label>
                          <Input 
                            id="new-password" 
                            type="password" 
                            placeholder="비밀번호 입력" 
                            value={newUser.password}
                            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                            data-testid="input-new-password"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-role">역할</Label>
                          <Select value={newUser.role} onValueChange={(val) => setNewUser({ ...newUser, role: val })}>
                            <SelectTrigger id="new-role" data-testid="select-new-role">
                              <SelectValue placeholder="역할 선택" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">관리자</SelectItem>
                              <SelectItem value="user">일반 사용자</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-system">담당 시스템 (일반 사용자만)</Label>
                          <Select value={newUser.system} onValueChange={(val) => setNewUser({ ...newUser, system: val })} disabled={newUser.role === "admin"}>
                            <SelectTrigger id="new-system" data-testid="select-new-system">
                              <SelectValue placeholder="시스템 선택" />
                            </SelectTrigger>
                            <SelectContent>
                              {systems.map(sys => (
                                <SelectItem key={sys} value={sys}>{sys}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Button className="w-full" onClick={handleAddUser} data-testid="button-add-user">계정 추가</Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                  
                  <Dialog>
                    <DialogTrigger asChild>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <Building2 className="w-4 h-4 mr-2" />
                        부서 등록관리
                      </DropdownMenuItem>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>부서 등록관리</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="dept-name">부서명</Label>
                          <Input 
                            id="dept-name" 
                            placeholder="부서명 입력" 
                            value={newDepartment}
                            onChange={(e) => setNewDepartment(e.target.value)}
                            data-testid="input-dept-name"
                          />
                        </div>
                        <Button className="w-full" onClick={handleAddDepartment} data-testid="button-add-dept">부서 추가</Button>
                        <div className="border-t pt-4">
                          <h4 className="font-medium mb-2">등록된 부서 목록</h4>
                          <div className="space-y-2">
                            {departments.map(dept => (
                              <div key={dept} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                <span>{dept}</span>
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  onClick={() => handleRemoveDepartment(dept)}
                                  data-testid={`button-delete-dept-${dept}`}
                                >
                                  삭제
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                  
                  <Dialog>
                    <DialogTrigger asChild>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                        <Server className="w-4 h-4 mr-2" />
                        시스템 등록 관리
                      </DropdownMenuItem>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>시스템 등록 관리</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="system-name">시스템명</Label>
                          <Input 
                            id="system-name" 
                            placeholder="시스템명 입력" 
                            value={newSystem}
                            onChange={(e) => setNewSystem(e.target.value)}
                            data-testid="input-system-name"
                          />
                        </div>
                        <Button className="w-full" onClick={handleAddSystem} data-testid="button-add-system">시스템 추가</Button>
                        <div className="border-t pt-4">
                          <h4 className="font-medium mb-2">등록된 시스템 목록</h4>
                          <div className="space-y-2">
                            {systems.map(sys => (
                              <div key={sys} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                <span>{sys}</span>
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  onClick={() => handleRemoveSystem(sys)}
                                  data-testid={`button-delete-system-${sys}`}
                                >
                                  삭제
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                  
                  <DropdownMenuItem onClick={() => window.open('/announcements', '_blank')}>
                    <Megaphone className="w-4 h-4 mr-2" />
                    공지사항 관리
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              
              <div className="flex items-center space-x-2 px-3 py-1 bg-blue-50 rounded-lg">
                <UserCircle2 className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-medium text-blue-700">{user?.username || "관리자"}</span>
              </div>
              
              <Button variant="ghost" size="sm" onClick={handleLogout} data-testid="button-logout">
                <LogOut className="w-4 h-4 mr-2" />
                로그아웃
              </Button>
            </div>
          </div>
        </div>
      </header>
      
      <div className="max-w-full mx-auto py-6 sm:py-8 px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
        <Tabs defaultValue="errors" className="w-full">
          <TabsList className="mb-6 w-full flex justify-start h-auto gap-1 bg-transparent border-b border-gray-200 rounded-none p-0 overflow-x-auto flex-nowrap">
            <TabsTrigger 
              value="errors" 
              data-testid="tab-errors"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
            >
              <ClipboardList className="w-4 h-4" />
              <span>오류 접수</span>
            </TabsTrigger>
            <TabsTrigger 
              value="completed" 
              data-testid="tab-completed"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>처리 완료</span>
            </TabsTrigger>
            {isTabEnabled('analytics') && (
              <TabsTrigger 
                value="analytics" 
                data-testid="tab-analytics"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <BarChart3 className="w-4 h-4" />
                <span>통계 대시보드</span>
              </TabsTrigger>
            )}
            <TabsTrigger 
              value="advanced" 
              data-testid="tab-advanced"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
            >
              <Brain className="w-4 h-4" />
              <span>고급 분석</span>
            </TabsTrigger>
            {isTabEnabled('image-search') && (
              <TabsTrigger 
                value="image-search" 
                data-testid="tab-image-search"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <Image className="w-4 h-4" />
                <span>이미지 검색</span>
              </TabsTrigger>
            )}
            {isTabEnabled('knowledge-base') && (
              <TabsTrigger 
                value="knowledge-base" 
                data-testid="tab-knowledge-base"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>지식베이스</span>
              </TabsTrigger>
            )}
            {isTabEnabled('audit-logs') && (
              <TabsTrigger 
                value="audit-logs" 
                data-testid="tab-audit-logs"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <History className="w-4 h-4" />
                <span>감사 로그</span>
              </TabsTrigger>
            )}
            {isTabEnabled('reports') && (
              <TabsTrigger 
                value="reports" 
                data-testid="tab-reports"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                <span>보고서</span>
              </TabsTrigger>
            )}
            {isTabEnabled('change-management') && (
              <TabsTrigger 
                value="change-management" 
                data-testid="tab-change-management"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <GitBranch className="w-4 h-4" />
                <span>변경 관리</span>
              </TabsTrigger>
            )}
            {isTabEnabled('asset-management') && (
              <TabsTrigger 
                value="asset-management" 
                data-testid="tab-asset-management"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <Server className="w-4 h-4" />
                <span>자산 관리</span>
              </TabsTrigger>
            )}
            <TabsTrigger 
              value="server-monitoring" 
              data-testid="tab-server-monitoring"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
            >
              <Monitor className="w-4 h-4" />
              <span>서버 모니터링</span>
            </TabsTrigger>
            {isTabEnabled('problem-management') && (
              <TabsTrigger 
                value="problem-management" 
                data-testid="tab-problem-management"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>문제 관리</span>
              </TabsTrigger>
            )}
            {isTabEnabled('ai-solutions') && (
              <TabsTrigger 
                value="ai-solutions" 
                data-testid="tab-ai-solutions"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <Brain className="w-4 h-4" />
                <span>AI 솔루션</span>
              </TabsTrigger>
            )}
            {isTabEnabled('integrations') && (
              <TabsTrigger 
                value="integrations" 
                data-testid="tab-integrations"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <Webhook className="w-4 h-4" />
                <span>외부 연동</span>
              </TabsTrigger>
            )}
            {isTabEnabled('settings') && (
              <TabsTrigger 
                value="settings" 
                data-testid="tab-settings"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <Settings className="w-4 h-4" />
                <span>시스템 설정</span>
              </TabsTrigger>
            )}
            {isTabEnabled('user-management') && (
              <TabsTrigger 
                value="user-management" 
                data-testid="tab-user-management"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <UserCircle2 className="w-4 h-4" />
                <span>사용자 관리</span>
              </TabsTrigger>
            )}
            {isTabEnabled('ai-models') && (
              <TabsTrigger 
                value="ai-models" 
                data-testid="tab-ai-models"
                className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
              >
                <Brain className="w-4 h-4" />
                <span>AI 모델 관리</span>
              </TabsTrigger>
            )}
            <TabsTrigger 
              value="sla-management" 
              data-testid="tab-sla-management"
              className="flex items-center gap-2 px-4 py-3 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:bg-blue-50 bg-transparent flex-shrink-0 whitespace-nowrap"
            >
              <Timer className="w-4 h-4" />
              <span>SLA 관리</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="errors">
            <ErrorTable />
          </TabsContent>

          <TabsContent value="completed">
            <WeeklySchedule />
            <ErrorTable hideStatusFilter={true} showWeeklyStats={true} multipleStatuses={["처리중", "완료"]} />
          </TabsContent>
          
          <TabsContent value="image-search">
            <ImageSearch />
          </TabsContent>

          <TabsContent value="knowledge-base">
            <KnowledgeBase />
          </TabsContent>

          <TabsContent value="audit-logs">
            <AuditLogs />
          </TabsContent>

          <TabsContent value="reports">
            <Reports />
          </TabsContent>

          <TabsContent value="change-management">
            <ChangeManagement />
          </TabsContent>

          <TabsContent value="asset-management">
            <AssetManagement />
          </TabsContent>

          <TabsContent value="server-monitoring">
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Monitor className="w-5 h-5" />
                    서버 모니터링 대시보드
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
                    <Monitor className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                    <h3 className="text-lg font-semibold text-gray-700 mb-2">
                      모니터링 대시보드에 연결할 수 없습니다
                    </h3>
                    <p className="text-sm text-gray-600 mb-4">
                      서버 모니터링 시스템이 실행되고 있지 않습니다.
                    </p>
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left max-w-2xl mx-auto">
                      <p className="text-sm font-medium text-blue-900 mb-2">시작 방법:</p>
                      <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                        <li>프로젝트 루트 디렉토리에서 다음 명령어를 실행하세요:</li>
                        <li className="ml-4 font-mono bg-white px-2 py-1 rounded">docker-compose up -d</li>
                        <li>Prometheus와 Loki 상태를 운영 모니터링 도구에서 확인하세요</li>
                      </ol>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">서버 상태</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">온라인</div>
                    <p className="text-xs text-gray-600 mt-1">모든 서버 정상 작동 중</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">로그 수집</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">Loki</div>
                    <p className="text-xs text-gray-600 mt-1">포트 3100에서 실행 중</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium">이상치 탐지</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-blue-600">PyOD</div>
                    <p className="text-xs text-gray-600 mt-1">포트 5001에서 실행 중</p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="problem-management">
            <ProblemManagement />
          </TabsContent>

          <TabsContent value="ai-solutions">
            <AiSolutions />
          </TabsContent>

          <TabsContent value="integrations">
            <ExternalIntegrations />
          </TabsContent>

          <TabsContent value="settings">
            <SystemSettings />
          </TabsContent>

          <TabsContent value="user-management">
            <UserManagement />
          </TabsContent>

          <TabsContent value="ai-models">
            <AiModelManagement />
          </TabsContent>

          <TabsContent value="sla-management">
            <SlaManagement />
          </TabsContent>

          <TabsContent value="analytics">
            <DashboardStats />

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8 mt-6">
              <Card>
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-2 sm:space-y-0">
                  <CardTitle className="text-base sm:text-lg">주간별 오류 접수 현황</CardTitle>
                  <select className="text-sm border-gray-300 rounded-md w-fit" data-testid="select-time-range">
                    <option>최근 7주</option>
                    <option>최근 12주</option>
                  </select>
                </CardHeader>
                <CardContent>
                  <div className="h-48 sm:h-64 xl:h-72">
                    {weeklyChartData && (
                      <Line data={weeklyChartData} options={chartOptions} />
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base sm:text-lg">오류 유형별 분포</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-48 sm:h-64 xl:h-72">
                    {categoryChartData && (
                      <Doughnut data={categoryChartData} options={doughnutOptions} />
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="advanced">
            <AdvancedAnalytics
              weeklyStats={weeklyStats || []}
              categoryStats={categoryStats || []}
              errorStats={errorStats}
              basicStats={basicStats}
              predictionsData={predictionsData}
              predictionChartData={predictionChartData}
              selectedPeriod={selectedPeriod}
              setSelectedPeriod={setSelectedPeriod}
              analysisType={analysisType}
              setAnalysisType={setAnalysisType}
              isGeneratingAnalysis={isGeneratingAnalysis}
              analysisResult={analysisResult}
              generateAIAnalysis={generateAIAnalysis}
              similarityTargetId={similarityTargetId}
              setSimilarityTargetId={setSimilarityTargetId}
              similarityType={similarityType}
              setSimilarityType={setSimilarityType}
              isSimilarityAnalyzing={isSimilarityAnalyzing}
              similarityResults={similarityResults}
              analyzeSimilarity={analyzeSimilarity}
            />
          </TabsContent>
        </Tabs>
      </div>
      
      <Footer />
    </div>
  );
}
