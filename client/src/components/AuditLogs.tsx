import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { History, Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface AuditLog {
  id: number;
  userId: string;
  username: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  changes: string | null;
  ipAddress: string | null;
  timestamp: number;
}

export default function AuditLogs() {
  const [resourceType, setResourceType] = useState<string>("");
  const [action, setAction] = useState<string>("");

  // 감사 로그 조회
  const { data, isLoading } = useQuery<{ logs: AuditLog[]; total: number }>({
    queryKey: ['/api/audit-logs', resourceType, action],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (resourceType) params.append('resourceType', resourceType);
      if (action) params.append('action', action);
      params.append('limit', '100');
      
      const response = await apiRequest(`/api/audit-logs?${params.toString()}`);
      return response;
    },
  });

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case "CREATE":
        return "bg-green-100 text-green-800";
      case "UPDATE":
        return "bg-blue-100 text-blue-800";
      case "DELETE":
        return "bg-red-100 text-red-800";
      case "LOGIN":
        return "bg-purple-100 text-purple-800";
      case "LOGOUT":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case "CREATE":
        return "생성";
      case "UPDATE":
        return "수정";
      case "DELETE":
        return "삭제";
      case "LOGIN":
        return "로그인";
      case "LOGOUT":
        return "로그아웃";
      default:
        return action;
    }
  };

  const getResourceTypeLabel = (resourceType: string) => {
    switch (resourceType) {
      case "error":
        return "오류";
      case "comment":
        return "댓글";
      case "knowledge_base":
        return "지식베이스";
      case "report":
        return "보고서";
      case "user":
        return "사용자";
      default:
        return resourceType;
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center">
          <History className="w-6 h-6 mr-2" />
          감사 로그
        </h2>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-lg">
            <Filter className="w-4 h-4 mr-2" />
            필터
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">리소스 타입</label>
              <Select value={resourceType || "all"} onValueChange={(value) => setResourceType(value === "all" ? "" : value)}>
                <SelectTrigger data-testid="select-resource-type">
                  <SelectValue placeholder="전체" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                  <SelectItem value="error">오류</SelectItem>
                  <SelectItem value="comment">댓글</SelectItem>
                  <SelectItem value="knowledge_base">지식베이스</SelectItem>
                  <SelectItem value="report">보고서</SelectItem>
                  <SelectItem value="user">사용자</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">작업</label>
              <Select value={action || "all"} onValueChange={(value) => setAction(value === "all" ? "" : value)}>
                <SelectTrigger data-testid="select-action">
                  <SelectValue placeholder="전체" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                  <SelectItem value="CREATE">생성</SelectItem>
                  <SelectItem value="UPDATE">수정</SelectItem>
                  <SelectItem value="DELETE">삭제</SelectItem>
                  <SelectItem value="LOGIN">로그인</SelectItem>
                  <SelectItem value="LOGOUT">로그아웃</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">로딩 중...</div>
          ) : data && data.logs.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>시간</TableHead>
                    <TableHead>사용자</TableHead>
                    <TableHead>작업</TableHead>
                    <TableHead>리소스</TableHead>
                    <TableHead>리소스 ID</TableHead>
                    <TableHead>IP 주소</TableHead>
                    <TableHead>변경 내용</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.logs.map((log) => (
                    <TableRow key={log.id} data-testid={`audit-log-${log.id}`}>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatDate(log.timestamp)}
                      </TableCell>
                      <TableCell className="font-medium">{log.username}</TableCell>
                      <TableCell>
                        <Badge className={`${getActionBadgeColor(log.action)}`}>
                          {getActionLabel(log.action)}
                        </Badge>
                      </TableCell>
                      <TableCell>{getResourceTypeLabel(log.resourceType)}</TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {log.resourceId || "-"}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {log.ipAddress || "-"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {log.changes ? (
                          <details className="cursor-pointer">
                            <summary className="text-blue-600 hover:underline">
                              보기
                            </summary>
                            <pre className="mt-2 p-2 bg-gray-50 rounded text-xs overflow-x-auto">
                              {JSON.stringify(JSON.parse(log.changes), null, 2)}
                            </pre>
                          </details>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <History className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p>감사 로그가 없습니다.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {data && data.total > 0 && (
        <div className="text-sm text-gray-500 text-right">
          총 {data.total}개의 로그
        </div>
      )}
    </div>
  );
}
