import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileText, Plus, Download, Trash2, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface Report {
  id: number;
  title: string;
  description: string | null;
  type: string;
  parameters: string | null;
  department: string | null;
  status: string;
  generatedBy: string;
  username: string;
  approvedBy: string | null;
  approvedByUsername: string | null;
  approvalDate: number | null;
  rejectionReason: string | null;
  timestamp: number;
  fileUrl: string | null;
}

export default function Reports() {
  const [reportType, setReportType] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newReport, setNewReport] = useState({
    title: "",
    description: "",
    type: "weekly",
    startDate: "",
    endDate: "",
  });
  const { toast } = useToast();

  // 보고서 목록 조회
  const { data, isLoading, refetch } = useQuery<{ reports: Report[]; total: number }>({
    queryKey: ['/api/reports', reportType],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (reportType) params.append('reportType', reportType);
      params.append('limit', '50');
      
      const response = await apiRequest(`/api/reports?${params.toString()}`);
      return response;
    },
  });

  // 보고서 생성
  const createMutation = useMutation({
    mutationFn: async () => {
      const filters = {
        startDate: newReport.startDate,
        endDate: newReport.endDate,
      };

      return await apiRequest('/api/reports', 'POST', {
        name: newReport.title,
        description: newReport.description,
        reportType: newReport.type,
        format: 'json',
        filters: filters,
      });
    },
    onSuccess: () => {
      toast({
        title: "보고서 생성 완료",
        description: "보고서가 성공적으로 생성되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/reports'] });
      setDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: "오류",
        description: "보고서 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 보고서 삭제
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/reports/${id}`, 'DELETE');
    },
    onSuccess: () => {
      toast({
        title: "삭제 완료",
        description: "보고서가 삭제되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/reports'] });
    },
    onError: () => {
      toast({
        title: "오류",
        description: "보고서 삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setNewReport({
      title: "",
      description: "",
      type: "weekly",
      startDate: "",
      endDate: "",
    });
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getReportTypeBadgeColor = (type: string) => {
    switch (type) {
      case "weekly":
        return "bg-blue-100 text-blue-800";
      case "monthly":
        return "bg-green-100 text-green-800";
      case "quarterly":
        return "bg-purple-100 text-purple-800";
      case "custom":
        return "bg-orange-100 text-orange-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getReportTypeLabel = (type: string) => {
    switch (type) {
      case "weekly":
        return "주간";
      case "monthly":
        return "월간";
      case "quarterly":
        return "분기";
      case "custom":
        return "맞춤";
      default:
        return type;
    }
  };

  const handleDownload = async (report: Report) => {
    if (!report.fileUrl) {
      toast({
        title: "다운로드 불가",
        description: "다운로드할 파일이 없습니다.",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch(report.fileUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.title}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "다운로드 시작",
        description: "보고서 다운로드가 시작되었습니다.",
      });
    } catch (error) {
      toast({
        title: "오류",
        description: "파일 다운로드에 실패했습니다.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center">
          <FileText className="w-6 h-6 mr-2" />
          보고서 관리
        </h2>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-report">
              <Plus className="w-4 h-4 mr-2" />
              보고서 생성
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>새 보고서 생성</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>제목 *</Label>
                <Input
                  data-testid="input-report-title"
                  value={newReport.title}
                  onChange={(e) => setNewReport({ ...newReport, title: e.target.value })}
                  placeholder="보고서 제목을 입력하세요"
                />
              </div>
              <div>
                <Label>설명</Label>
                <Input
                  data-testid="input-report-description"
                  value={newReport.description}
                  onChange={(e) => setNewReport({ ...newReport, description: e.target.value })}
                  placeholder="보고서 설명 (선택사항)"
                />
              </div>
              <div>
                <Label>보고서 유형 *</Label>
                <Select
                  value={newReport.type}
                  onValueChange={(value) => setNewReport({ ...newReport, type: value })}
                >
                  <SelectTrigger data-testid="select-report-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">주간 보고서</SelectItem>
                    <SelectItem value="monthly">월간 보고서</SelectItem>
                    <SelectItem value="quarterly">분기 보고서</SelectItem>
                    <SelectItem value="custom">맞춤 보고서</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>시작일 *</Label>
                <Input
                  data-testid="input-start-date"
                  type="date"
                  value={newReport.startDate}
                  onChange={(e) => setNewReport({ ...newReport, startDate: e.target.value })}
                />
              </div>
              <div>
                <Label>종료일 *</Label>
                <Input
                  data-testid="input-end-date"
                  type="date"
                  value={newReport.endDate}
                  onChange={(e) => setNewReport({ ...newReport, endDate: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(false);
                    resetForm();
                  }}
                  data-testid="button-cancel-report"
                >
                  취소
                </Button>
                <Button
                  onClick={() => createMutation.mutate()}
                  disabled={!newReport.title || !newReport.startDate || !newReport.endDate || createMutation.isPending}
                  data-testid="button-submit-report"
                >
                  {createMutation.isPending ? "생성 중..." : "생성"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="mb-2 block">보고서 유형</Label>
              <Select value={reportType || "all"} onValueChange={(value) => setReportType(value === "all" ? "" : value)}>
                <SelectTrigger data-testid="select-filter-type">
                  <SelectValue placeholder="전체" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                  <SelectItem value="weekly">주간</SelectItem>
                  <SelectItem value="monthly">월간</SelectItem>
                  <SelectItem value="quarterly">분기</SelectItem>
                  <SelectItem value="custom">맞춤</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reports Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">로딩 중...</div>
          ) : data && data.reports.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>제목</TableHead>
                    <TableHead>유형</TableHead>
                    <TableHead>설명</TableHead>
                    <TableHead>생성자</TableHead>
                    <TableHead>생성일</TableHead>
                    <TableHead className="text-right">작업</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.reports.map((report) => (
                    <TableRow key={report.id} data-testid={`report-${report.id}`}>
                      <TableCell className="font-medium">{report.title}</TableCell>
                      <TableCell>
                        <Badge className={`${getReportTypeBadgeColor(report.type)}`}>
                          {getReportTypeLabel(report.type)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {report.description || "-"}
                      </TableCell>
                      <TableCell className="text-sm">{report.username}</TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatDate(report.timestamp)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownload(report)}
                            data-testid={`button-download-${report.id}`}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              if (confirm("정말 이 보고서를 삭제하시겠습니까?")) {
                                deleteMutation.mutate(report.id);
                              }
                            }}
                            data-testid={`button-delete-${report.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p>생성된 보고서가 없습니다.</p>
              <p className="text-sm mt-1">상단의 "보고서 생성" 버튼을 눌러 새 보고서를 만드세요.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {data && data.total > 0 && (
        <div className="text-sm text-gray-500 text-right">
          총 {data.total}개의 보고서
        </div>
      )}
    </div>
  );
}
