import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, Plus, Trash2, ArrowRightCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Problem } from "@shared/schema";

export default function ProblemManagement() {
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    status: "조사중",
    priority: "보통",
    category: "",
    rootCause: "",
    solution: "",
    workaround: "",
    assignedTo: "",
    assignedToUsername: "",
  });
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{ problems: Problem[]; total: number }>({
    queryKey: ['/api/problems', filterStatus, filterPriority, filterCategory],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterStatus && filterStatus !== 'all') params.append('status', filterStatus);
      if (filterPriority && filterPriority !== 'all') params.append('priority', filterPriority);
      if (filterCategory && filterCategory !== 'all') params.append('category', filterCategory);
      params.append('limit', '100');
      
      const response = await apiRequest(`/api/problems?${params.toString()}`);
      return response;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (editingId) {
        return await apiRequest(`/api/problems/${editingId}`, 'PATCH', formData);
      } else {
        return await apiRequest('/api/problems', 'POST', formData);
      }
    },
    onSuccess: () => {
      toast({
        title: editingId ? "문제 수정 완료" : "문제 생성 완료",
        description: editingId ? "문제가 수정되었습니다." : "문제가 생성되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/problems'] });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "작업에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/problems/${id}`, 'DELETE');
    },
    onSuccess: () => {
      toast({
        title: "삭제 완료",
        description: "문제가 삭제되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/problems'] });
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
      status: "조사중",
      priority: "보통",
      category: "",
      rootCause: "",
      solution: "",
      workaround: "",
      assignedTo: "",
      assignedToUsername: "",
    });
    setEditingId(null);
  };

  const handleEdit = (problem: Problem) => {
    setFormData({
      title: problem.title,
      description: problem.description,
      status: problem.status,
      priority: problem.priority,
      category: problem.category || "",
      rootCause: problem.rootCause || "",
      solution: problem.solution || "",
      workaround: problem.workaround || "",
      assignedTo: problem.assignedTo || "",
      assignedToUsername: problem.assignedToUsername || "",
    });
    setEditingId(problem.id);
    setDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      "조사중": "default",
      "근본원인분석중": "secondary",
      "해결책개발중": "outline",
      "해결됨": "default",
      "종료됨": "secondary",
    };
    return <Badge variant={variants[status] || "default"}>{status}</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    const colors: Record<string, string> = {
      "긴급": "bg-red-100 text-red-800",
      "높음": "bg-orange-100 text-orange-800",
      "보통": "bg-blue-100 text-blue-800",
      "낮음": "bg-gray-100 text-gray-800",
    };
    return <Badge className={colors[priority] || ""}>{priority}</Badge>;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              문제 관리 (Problem Management)
            </CardTitle>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={resetForm} data-testid="button-create-problem">
                  <Plus className="w-4 h-4 mr-2" />
                  문제 등록
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingId ? "문제 수정" : "새 문제 등록"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div>
                    <Label htmlFor="title">문제 제목</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="문제 제목을 입력하세요"
                      data-testid="input-problem-title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">문제 설명</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="문제에 대한 자세한 설명을 입력하세요"
                      rows={4}
                      data-testid="textarea-problem-description"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="status">상태</Label>
                      <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                        <SelectTrigger data-testid="select-problem-status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="조사중">조사중</SelectItem>
                          <SelectItem value="근본원인분석중">근본원인분석중</SelectItem>
                          <SelectItem value="해결책개발중">해결책개발중</SelectItem>
                          <SelectItem value="해결됨">해결됨</SelectItem>
                          <SelectItem value="종료됨">종료됨</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="priority">우선순위</Label>
                      <Select value={formData.priority} onValueChange={(value) => setFormData({ ...formData, priority: value })}>
                        <SelectTrigger data-testid="select-problem-priority">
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
                  <div>
                    <Label htmlFor="category">카테고리</Label>
                    <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                      <SelectTrigger data-testid="select-problem-category">
                        <SelectValue placeholder="카테고리 선택" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="하드웨어">하드웨어</SelectItem>
                        <SelectItem value="소프트웨어">소프트웨어</SelectItem>
                        <SelectItem value="네트워크">네트워크</SelectItem>
                        <SelectItem value="프로세스">프로세스</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="rootCause">근본 원인</Label>
                    <Textarea
                      id="rootCause"
                      value={formData.rootCause}
                      onChange={(e) => setFormData({ ...formData, rootCause: e.target.value })}
                      placeholder="근본 원인을 입력하세요"
                      rows={3}
                      data-testid="textarea-root-cause"
                    />
                  </div>
                  <div>
                    <Label htmlFor="workaround">임시 해결책 (Workaround)</Label>
                    <Textarea
                      id="workaround"
                      value={formData.workaround}
                      onChange={(e) => setFormData({ ...formData, workaround: e.target.value })}
                      placeholder="임시 해결책을 입력하세요"
                      rows={2}
                      data-testid="textarea-workaround"
                    />
                  </div>
                  <div>
                    <Label htmlFor="solution">영구 해결책</Label>
                    <Textarea
                      id="solution"
                      value={formData.solution}
                      onChange={(e) => setFormData({ ...formData, solution: e.target.value })}
                      placeholder="영구 해결책을 입력하세요"
                      rows={2}
                      data-testid="textarea-solution"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-4">
                    <Button variant="outline" onClick={() => setDialogOpen(false)} data-testid="button-cancel">
                      취소
                    </Button>
                    <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending} data-testid="button-submit-problem">
                      {createMutation.isPending ? "처리 중..." : (editingId ? "수정" : "등록")}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[180px]" data-testid="select-filter-status">
                <SelectValue placeholder="상태 필터" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                <SelectItem value="조사중">조사중</SelectItem>
                <SelectItem value="근본원인분석중">근본원인분석중</SelectItem>
                <SelectItem value="해결책개발중">해결책개발중</SelectItem>
                <SelectItem value="해결됨">해결됨</SelectItem>
                <SelectItem value="종료됨">종료됨</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="w-[180px]" data-testid="select-filter-priority">
                <SelectValue placeholder="우선순위 필터" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                <SelectItem value="긴급">긴급</SelectItem>
                <SelectItem value="높음">높음</SelectItem>
                <SelectItem value="보통">보통</SelectItem>
                <SelectItem value="낮음">낮음</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-[180px]" data-testid="select-filter-category">
                <SelectValue placeholder="카테고리 필터" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                <SelectItem value="하드웨어">하드웨어</SelectItem>
                <SelectItem value="소프트웨어">소프트웨어</SelectItem>
                <SelectItem value="네트워크">네트워크</SelectItem>
                <SelectItem value="프로세스">프로세스</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-gray-500">로딩 중...</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>제목</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>우선순위</TableHead>
                  <TableHead>카테고리</TableHead>
                  <TableHead>담당자</TableHead>
                  <TableHead>생성일</TableHead>
                  <TableHead>작업</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.problems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-gray-500">
                      등록된 문제가 없습니다.
                    </TableCell>
                  </TableRow>
                ) : (
                  data?.problems.map((problem) => (
                    <TableRow key={problem.id} data-testid={`row-problem-${problem.id}`}>
                      <TableCell>{problem.id}</TableCell>
                      <TableCell className="font-medium">{problem.title}</TableCell>
                      <TableCell>{getStatusBadge(problem.status)}</TableCell>
                      <TableCell>{getPriorityBadge(problem.priority)}</TableCell>
                      <TableCell>{problem.category || "-"}</TableCell>
                      <TableCell>{problem.assignedToUsername || "-"}</TableCell>
                      <TableCell>{new Date(problem.createdAt * 1000).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(problem)}
                            data-testid={`button-edit-problem-${problem.id}`}
                          >
                            <ArrowRightCircle className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteMutation.mutate(problem.id)}
                            disabled={deleteMutation.isPending}
                            data-testid={`button-delete-problem-${problem.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
