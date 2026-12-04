import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GitBranch, Plus, CheckCircle, XCircle, Clock, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface ChangeRequest {
  id: number;
  title: string;
  description: string | null;
  changeType: string;
  priority: string;
  status: string;
  department: string | null;
  requestedBy: string;
  requestedByUsername: string;
  approvedBy: string | null;
  approvedByUsername: string | null;
  approvalDate: number | null;
  rejectionReason: string | null;
  scheduledDate: number | null;
  impactAnalysis: string | null;
  rollbackPlan: string | null;
  createdAt: number;
  updatedAt: number;
}

export default function ChangeManagement() {
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    changeType: "소프트웨어",
    priority: "보통",
    status: "대기중",
    scheduledDate: "",
    impactAnalysis: "",
    rollbackPlan: "",
  });
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{ changeRequests: ChangeRequest[]; total: number }>({
    queryKey: ['/api/change-requests', filterStatus, filterType],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterStatus) params.append('status', filterStatus);
      if (filterType) params.append('changeType', filterType);
      params.append('limit', '100');
      
      const response = await apiRequest(`/api/change-requests?${params.toString()}`);
      return response;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...formData,
        scheduledDate: formData.scheduledDate ? Math.floor(new Date(formData.scheduledDate).getTime() / 1000) : null,
      };

      if (editingId) {
        return await apiRequest(`/api/change-requests/${editingId}`, 'PATCH', payload);
      } else {
        return await apiRequest('/api/change-requests', 'POST', payload);
      }
    },
    onSuccess: () => {
      toast({
        title: editingId ? "변경 요청 수정 완료" : "변경 요청 생성 완료",
        description: editingId ? "변경 요청이 수정되었습니다." : "변경 요청이 생성되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/change-requests'] });
      setDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: "오류",
        description: "작업에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/change-requests/${id}/approve`, 'POST');
    },
    onSuccess: () => {
      toast({
        title: "승인 완료",
        description: "변경 요청이 승인되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/change-requests'] });
    },
    onError: () => {
      toast({
        title: "오류",
        description: "승인에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/change-requests/${id}`, 'DELETE');
    },
    onSuccess: () => {
      toast({
        title: "삭제 완료",
        description: "변경 요청이 삭제되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/change-requests'] });
    },
    onError: () => {
      toast({
        title: "오류",
        description: "삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      changeType: "소프트웨어",
      priority: "보통",
      status: "대기중",
      scheduledDate: "",
      impactAnalysis: "",
      rollbackPlan: "",
    });
    setEditingId(null);
  };

  const handleEdit = (changeRequest: ChangeRequest) => {
    setFormData({
      title: changeRequest.title,
      description: changeRequest.description || "",
      changeType: changeRequest.changeType,
      priority: changeRequest.priority,
      status: changeRequest.status,
      scheduledDate: changeRequest.scheduledDate 
        ? new Date(changeRequest.scheduledDate * 1000).toISOString().slice(0, 16)
        : "",
      impactAnalysis: changeRequest.impactAnalysis || "",
      rollbackPlan: changeRequest.rollbackPlan || "",
    });
    setEditingId(changeRequest.id);
    setDialogOpen(true);
  };

  const formatDate = (timestamp: number | null) => {
    if (!timestamp) return "-";
    const date = new Date(timestamp * 1000);
    return date.toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      "대기중": "secondary",
      "검토중": "default",
      "승인됨": "default",
      "거부됨": "destructive",
      "구현중": "default",
      "완료": "default",
    };
    const colors: Record<string, string> = {
      "대기중": "bg-yellow-100 text-yellow-800",
      "검토중": "bg-blue-100 text-blue-800",
      "승인됨": "bg-green-100 text-green-800",
      "거부됨": "bg-red-100 text-red-800",
      "구현중": "bg-purple-100 text-purple-800",
      "완료": "bg-gray-100 text-gray-800",
    };
    return <Badge className={colors[status] || ""}>{status}</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    const colors: Record<string, string> = {
      "긴급": "bg-red-500 text-white",
      "높음": "bg-orange-500 text-white",
      "보통": "bg-blue-500 text-white",
      "낮음": "bg-gray-500 text-white",
    };
    return <Badge className={colors[priority] || ""}>{priority}</Badge>;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5" />
              변경 관리
            </CardTitle>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={resetForm} data-testid="button-create-change">
                  <Plus className="mr-2 h-4 w-4" />
                  변경 요청 생성
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingId ? "변경 요청 수정" : "변경 요청 생성"}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="title">제목 *</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="변경 요청 제목"
                      data-testid="input-change-title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">설명</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="변경 내용 상세 설명"
                      rows={4}
                      data-testid="input-change-description"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="changeType">변경 유형</Label>
                      <Select
                        value={formData.changeType}
                        onValueChange={(value) => setFormData({ ...formData, changeType: value })}
                      >
                        <SelectTrigger data-testid="select-change-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="소프트웨어">소프트웨어</SelectItem>
                          <SelectItem value="하드웨어">하드웨어</SelectItem>
                          <SelectItem value="프로세스">프로세스</SelectItem>
                          <SelectItem value="네트워크">네트워크</SelectItem>
                          <SelectItem value="기타">기타</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="priority">우선순위</Label>
                      <Select
                        value={formData.priority}
                        onValueChange={(value) => setFormData({ ...formData, priority: value })}
                      >
                        <SelectTrigger data-testid="select-change-priority">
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
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="status">상태</Label>
                      <Select
                        value={formData.status}
                        onValueChange={(value) => setFormData({ ...formData, status: value })}
                      >
                        <SelectTrigger data-testid="select-change-status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="대기중">대기중</SelectItem>
                          <SelectItem value="검토중">검토중</SelectItem>
                          <SelectItem value="승인됨">승인됨</SelectItem>
                          <SelectItem value="거부됨">거부됨</SelectItem>
                          <SelectItem value="구현중">구현중</SelectItem>
                          <SelectItem value="완료">완료</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="scheduledDate">예정일</Label>
                      <Input
                        id="scheduledDate"
                        type="datetime-local"
                        value={formData.scheduledDate}
                        onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                        data-testid="input-scheduled-date"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="impactAnalysis">영향 분석</Label>
                    <Textarea
                      id="impactAnalysis"
                      value={formData.impactAnalysis}
                      onChange={(e) => setFormData({ ...formData, impactAnalysis: e.target.value })}
                      placeholder="변경으로 인한 시스템 영향 분석"
                      rows={3}
                      data-testid="input-impact-analysis"
                    />
                  </div>
                  <div>
                    <Label htmlFor="rollbackPlan">롤백 계획</Label>
                    <Textarea
                      id="rollbackPlan"
                      value={formData.rollbackPlan}
                      onChange={(e) => setFormData({ ...formData, rollbackPlan: e.target.value })}
                      placeholder="문제 발생 시 이전 상태로 복구하는 계획"
                      rows={3}
                      data-testid="input-rollback-plan"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDialogOpen(false);
                        resetForm();
                      }}
                      data-testid="button-cancel-change"
                    >
                      취소
                    </Button>
                    <Button
                      onClick={() => createMutation.mutate()}
                      disabled={!formData.title || createMutation.isPending}
                      data-testid="button-save-change"
                    >
                      {createMutation.isPending ? "처리중..." : editingId ? "수정" : "생성"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-4">
            <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value === "모두" ? "" : value)}>
              <SelectTrigger className="w-[200px]" data-testid="filter-status">
                <SelectValue placeholder="상태 필터" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="모두">전체</SelectItem>
                <SelectItem value="대기중">대기중</SelectItem>
                <SelectItem value="검토중">검토중</SelectItem>
                <SelectItem value="승인됨">승인됨</SelectItem>
                <SelectItem value="거부됨">거부됨</SelectItem>
                <SelectItem value="구현중">구현중</SelectItem>
                <SelectItem value="완료">완료</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={(value) => setFilterType(value === "모두" ? "" : value)}>
              <SelectTrigger className="w-[200px]" data-testid="filter-type">
                <SelectValue placeholder="변경 유형 필터" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="모두">전체</SelectItem>
                <SelectItem value="소프트웨어">소프트웨어</SelectItem>
                <SelectItem value="하드웨어">하드웨어</SelectItem>
                <SelectItem value="프로세스">프로세스</SelectItem>
                <SelectItem value="네트워크">네트워크</SelectItem>
                <SelectItem value="기타">기타</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="text-center py-8">로딩 중...</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>제목</TableHead>
                  <TableHead>변경 유형</TableHead>
                  <TableHead>우선순위</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>요청자</TableHead>
                  <TableHead>예정일</TableHead>
                  <TableHead>승인자</TableHead>
                  <TableHead>작업</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.changeRequests.map((cr) => (
                  <TableRow key={cr.id} data-testid={`row-change-${cr.id}`}>
                    <TableCell>{cr.id}</TableCell>
                    <TableCell className="font-medium">{cr.title}</TableCell>
                    <TableCell>{cr.changeType}</TableCell>
                    <TableCell>{getPriorityBadge(cr.priority)}</TableCell>
                    <TableCell>{getStatusBadge(cr.status)}</TableCell>
                    <TableCell>{cr.requestedByUsername}</TableCell>
                    <TableCell>{formatDate(cr.scheduledDate)}</TableCell>
                    <TableCell>{cr.approvedByUsername || "-"}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {cr.status !== "승인됨" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => approveMutation.mutate(cr.id)}
                            disabled={approveMutation.isPending}
                            data-testid={`button-approve-${cr.id}`}
                          >
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(cr)}
                          data-testid={`button-edit-${cr.id}`}
                        >
                          수정
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => deleteMutation.mutate(cr.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-${cr.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!data?.changeRequests.length && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      변경 요청이 없습니다.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
