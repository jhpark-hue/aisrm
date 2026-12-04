import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Clock, Calendar, TrendingUp, AlertTriangle, Plus, Edit2, Trash2, CheckCircle2 } from "lucide-react";
import type { SlaPolicy, Holiday } from "@shared/schema";
import { Bar, Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement } from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

interface SlaStatistics {
  period: string;
  department?: string;
  total: number;
  response: {
    met: number;
    breached: number;
    rate: string;
  };
  resolution: {
    met: number;
    breached: number;
    rate: string;
  };
  byPriority: Array<{
    priority: string;
    total: number;
  }>;
}

function SlaPolicies() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<SlaPolicy | null>(null);

  const { data: policies = [], isLoading } = useQuery<SlaPolicy[]>({
    queryKey: ['/api/sla/policies'],
    select: (data: any) => data?.data || [],
  });

  const createMutation = useMutation({
    mutationFn: async (policy: Partial<SlaPolicy>) => {
      return apiRequest('/api/sla/policies', 'POST', policy);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sla/policies'] });
      toast({ title: "SLA 정책이 생성되었습니다." });
      setIsDialogOpen(false);
      setEditingPolicy(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...policy }: Partial<SlaPolicy> & { id: number }) => {
      return apiRequest(`/api/sla/policies/${id}`, 'PATCH', policy);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sla/policies'] });
      toast({ title: "SLA 정책이 수정되었습니다." });
      setIsDialogOpen(false);
      setEditingPolicy(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/sla/policies/${id}`, 'DELETE');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sla/policies'] });
      toast({ title: "SLA 정책이 삭제되었습니다." });
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const policy = {
      name: formData.get('name') as string,
      description: formData.get('description') as string,
      priority: formData.get('priority') as string,
      responseTimeMinutes: parseInt(formData.get('responseTimeMinutes') as string),
      resolutionTimeMinutes: parseInt(formData.get('resolutionTimeMinutes') as string),
      isActive: formData.get('isActive') === 'true' ? 1 : 0,
    };

    if (editingPolicy) {
      updateMutation.mutate({ ...policy, id: editingPolicy.id });
    } else {
      createMutation.mutate(policy);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              SLA 정책 관리
            </CardTitle>
            <CardDescription>우선순위별 SLA 응답 및 해결 시간 설정</CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) setEditingPolicy(null);
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-sla-policy">
                <Plus className="w-4 h-4 mr-2" />
                정책 추가
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingPolicy ? 'SLA 정책 수정' : '새 SLA 정책'}</DialogTitle>
                <DialogDescription>
                  우선순위별 SLA 응답 및 해결 시간을 설정합니다.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">정책명</Label>
                    <Input
                      id="name"
                      name="name"
                      defaultValue={editingPolicy?.name}
                      required
                      data-testid="input-policy-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="priority">우선순위</Label>
                    <Select name="priority" defaultValue={editingPolicy?.priority || '보통'} required>
                      <SelectTrigger data-testid="select-priority">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="긴급">긴급</SelectItem>
                        <SelectItem value="높음">높음</SelectItem>
                        <SelectItem value="보통">보통</SelectItem>
                        <SelectItem value="낮음">낮음</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">설명</Label>
                  <Input
                    id="description"
                    name="description"
                    defaultValue={editingPolicy?.description || ''}
                    data-testid="input-policy-description"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="responseTimeMinutes">응답 시간 (분)</Label>
                    <Input
                      id="responseTimeMinutes"
                      name="responseTimeMinutes"
                      type="number"
                      defaultValue={editingPolicy?.responseTimeMinutes}
                      required
                      data-testid="input-response-time"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="resolutionTimeMinutes">해결 시간 (분)</Label>
                    <Input
                      id="resolutionTimeMinutes"
                      name="resolutionTimeMinutes"
                      type="number"
                      defaultValue={editingPolicy?.resolutionTimeMinutes}
                      required
                      data-testid="input-resolution-time"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="isActive">활성화</Label>
                  <Select name="isActive" defaultValue={editingPolicy?.isActive ? 'true' : 'false'}>
                    <SelectTrigger data-testid="select-is-active">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="true">활성</SelectItem>
                      <SelectItem value="false">비활성</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => {
                    setIsDialogOpen(false);
                    setEditingPolicy(null);
                  }} data-testid="button-cancel-policy">
                    취소
                  </Button>
                  <Button type="submit" data-testid="button-submit-policy">
                    {editingPolicy ? '수정' : '생성'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8">로딩 중...</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>정책명</TableHead>
                <TableHead>우선순위</TableHead>
                <TableHead>응답 시간</TableHead>
                <TableHead>해결 시간</TableHead>
                <TableHead>상태</TableHead>
                <TableHead className="text-right">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {policies.map((policy) => (
                <TableRow key={policy.id} data-testid={`row-policy-${policy.id}`}>
                  <TableCell className="font-medium">{policy.name}</TableCell>
                  <TableCell>
                    <Badge variant={
                      policy.priority === '긴급' ? 'destructive' :
                      policy.priority === '높음' ? 'default' :
                      policy.priority === '보통' ? 'secondary' : 'outline'
                    }>
                      {policy.priority}
                    </Badge>
                  </TableCell>
                  <TableCell>{policy.responseTimeMinutes}분</TableCell>
                  <TableCell>{policy.resolutionTimeMinutes}분</TableCell>
                  <TableCell>
                    {policy.isActive ? (
                      <Badge variant="default" className="bg-green-500">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        활성
                      </Badge>
                    ) : (
                      <Badge variant="outline">비활성</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingPolicy(policy);
                          setIsDialogOpen(true);
                        }}
                        data-testid={`button-edit-policy-${policy.id}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (confirm('이 SLA 정책을 삭제하시겠습니까?')) {
                            deleteMutation.mutate(policy.id);
                          }
                        }}
                        data-testid={`button-delete-policy-${policy.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function HolidayManagement() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: holidays = [], isLoading } = useQuery<Holiday[]>({
    queryKey: ['/api/sla/holidays'],
    select: (data: any) => data?.data || [],
  });

  const createMutation = useMutation({
    mutationFn: async (holiday: { date: number; name: string }) => {
      return apiRequest('/api/sla/holidays', 'POST', holiday);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sla/holidays'] });
      toast({ title: "공휴일이 추가되었습니다." });
      setIsDialogOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/sla/holidays/${id}`, 'DELETE');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sla/holidays'] });
      toast({ title: "공휴일이 삭제되었습니다." });
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const dateStr = formData.get('date') as string;
    const name = formData.get('name') as string;

    createMutation.mutate({
      date: Math.floor(new Date(dateStr).getTime() / 1000),
      name,
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              공휴일 관리
            </CardTitle>
            <CardDescription>SLA 계산에서 제외할 공휴일 설정</CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-holiday">
                <Plus className="w-4 h-4 mr-2" />
                공휴일 추가
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>새 공휴일</DialogTitle>
                <DialogDescription>
                  SLA 계산에서 제외할 공휴일을 추가합니다.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="date">날짜</Label>
                  <Input
                    id="date"
                    name="date"
                    type="date"
                    required
                    data-testid="input-holiday-date"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="name">공휴일명</Label>
                  <Input
                    id="name"
                    name="name"
                    required
                    data-testid="input-holiday-name"
                    placeholder="예: 설날"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} data-testid="button-cancel-holiday">
                    취소
                  </Button>
                  <Button type="submit" data-testid="button-submit-holiday">
                    추가
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8">로딩 중...</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>날짜</TableHead>
                <TableHead>공휴일명</TableHead>
                <TableHead className="text-right">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {holidays.map((holiday) => (
                <TableRow key={holiday.id} data-testid={`row-holiday-${holiday.id}`}>
                  <TableCell>
                    {new Date(holiday.date * 1000).toLocaleDateString('ko-KR', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </TableCell>
                  <TableCell>{holiday.name}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (confirm('이 공휴일을 삭제하시겠습니까?')) {
                          deleteMutation.mutate(holiday.id);
                        }
                      }}
                      data-testid={`button-delete-holiday-${holiday.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function SlaStatistics() {
  const [period, setPeriod] = useState('weekly');

  const { data: stats, isLoading } = useQuery<SlaStatistics>({
    queryKey: ['/api/sla/statistics', period],
    select: (data: any) => data?.data || data,
  });

  if (isLoading) {
    return <div className="text-center py-8">로딩 중...</div>;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              SLA 준수율 통계
            </CardTitle>
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-40" data-testid="select-period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">일간</SelectItem>
                <SelectItem value="weekly">주간</SelectItem>
                <SelectItem value="monthly">월간</SelectItem>
                <SelectItem value="quarterly">분기</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">총 오류</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats?.total || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">응답 SLA 준수율</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-2">
                  <div className="text-3xl font-bold">{stats?.response.rate || '0'}%</div>
                  <div className="text-sm text-gray-500">
                    ({stats?.response.met || 0}/{stats?.total || 0})
                  </div>
                </div>
                {stats && stats.response.breached > 0 && (
                  <div className="mt-2 flex items-center gap-1 text-red-600 text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    {stats.response.breached}건 위반
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">해결 SLA 준수율</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-2">
                  <div className="text-3xl font-bold">{stats?.resolution.rate || '0'}%</div>
                  <div className="text-sm text-gray-500">
                    ({stats?.resolution.met || 0}/{stats?.total || 0})
                  </div>
                </div>
                {stats && stats.resolution.breached > 0 && (
                  <div className="mt-2 flex items-center gap-1 text-red-600 text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    {stats.resolution.breached}건 위반
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {stats && stats.byPriority.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold mb-4">우선순위별 분포</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>우선순위</TableHead>
                    <TableHead className="text-right">건수</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.byPriority.map((item) => (
                    <TableRow key={item.priority}>
                      <TableCell>
                        <Badge variant={
                          item.priority === '긴급' ? 'destructive' :
                          item.priority === '높음' ? 'default' :
                          item.priority === '보통' ? 'secondary' : 'outline'
                        }>
                          {item.priority}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">{item.total}건</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {stats && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">SLA 달성률</CardTitle>
              <CardDescription>응답 및 해결 SLA 준수 비율</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 flex items-center justify-center">
                <Doughnut
                  data={{
                    labels: ['응답 SLA 달성', '응답 SLA 위반', '해결 SLA 달성', '해결 SLA 위반'],
                    datasets: [{
                      data: [stats.response.met, stats.response.breached, stats.resolution.met, stats.resolution.breached],
                      backgroundColor: ['#10b981', '#ef4444', '#3b82f6', '#f59e0b'],
                      borderWidth: 2,
                      borderColor: '#ffffff',
                    }],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'bottom',
                        labels: {
                          boxWidth: 12,
                          font: { size: 11 },
                        },
                      },
                      tooltip: {
                        callbacks: {
                          label: (context) => {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = stats.total || 1;
                            const percentage = ((value / total) * 100).toFixed(1);
                            return `${label}: ${value}건 (${percentage}%)`;
                          },
                        },
                      },
                    },
                  }}
                  data-testid="chart-sla-achievement"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">우선순위별 SLA 준수율</CardTitle>
              <CardDescription>우선순위별 건수 및 달성률</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <Bar
                  data={{
                    labels: stats.byPriority.map(p => p.priority),
                    datasets: [{
                      label: '건수',
                      data: stats.byPriority.map(p => p.total),
                      backgroundColor: stats.byPriority.map(p =>
                        p.priority === '긴급' ? '#ef4444' :
                        p.priority === '높음' ? '#f59e0b' :
                        p.priority === '보통' ? '#3b82f6' : '#6b7280'
                      ),
                      borderRadius: 4,
                    }],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        display: false,
                      },
                      tooltip: {
                        callbacks: {
                          label: (context) => {
                            const value = context.parsed.y || 0;
                            return `건수: ${value}건`;
                          },
                        },
                      },
                    },
                    scales: {
                      y: {
                        beginAtZero: true,
                        ticks: {
                          stepSize: 1,
                        },
                      },
                    },
                  }}
                  data-testid="chart-priority-distribution"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function SlaManagement() {
  return (
    <Tabs defaultValue="policies" className="w-full">
      <TabsList className="mb-4">
        <TabsTrigger value="policies" data-testid="tab-sla-policies">
          <Clock className="w-4 h-4 mr-2" />
          SLA 정책
        </TabsTrigger>
        <TabsTrigger value="holidays" data-testid="tab-sla-holidays">
          <Calendar className="w-4 h-4 mr-2" />
          공휴일
        </TabsTrigger>
        <TabsTrigger value="statistics" data-testid="tab-sla-statistics">
          <TrendingUp className="w-4 h-4 mr-2" />
          통계
        </TabsTrigger>
      </TabsList>

      <TabsContent value="policies">
        <SlaPolicies />
      </TabsContent>

      <TabsContent value="holidays">
        <HolidayManagement />
      </TabsContent>

      <TabsContent value="statistics">
        <SlaStatistics />
      </TabsContent>
    </Tabs>
  );
}
