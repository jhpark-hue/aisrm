import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Calendar, FileText, CheckCircle2 } from "lucide-react";
import type { Error, DeskUser } from "@shared/schema";

export default function DeskCompletedPage() {
  const [, setLocation] = useLocation();

  // Desk 사용자 정보 조회
  const { data: deskUser, isLoading: userLoading } = useQuery<DeskUser>({
    queryKey: ["/api/desk/user"],
    retry: false,
  });

  // 로그인하지 않은 경우 로그인 페이지로 리다이렉트
  if (!userLoading && !deskUser) {
    setLocation("/desk-login");
    return null;
  }

  // Desk 사용자의 처리 완료된 오류 목록 조회
  const { data: errorsResponse, isLoading: errorsLoading } = useQuery<{ errors: Error[]; total: number }>({
    queryKey: ["/api/desk/errors", { status: "완료" }],
    enabled: !!deskUser,
  });

  // API가 이미 필터링된 결과를 반환
  const completedErrors = errorsResponse?.errors || [];

  const formatDate = (timestamp: number | null) => {
    if (!timestamp) return "-";
    return new Date(timestamp * 1000).toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (userLoading || errorsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-gray-600 dark:text-gray-400">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 헤더 */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                onClick={() => setLocation("/desk")}
                variant="ghost"
                size="sm"
                data-testid="button-back"
                className="flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                뒤로
              </Button>
              <div className="flex items-center gap-3">
                <div className="bg-green-500 rounded-lg p-2">
                  <CheckCircle2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                    처리 완료 내역
                  </h1>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {deskUser?.reporterName}님의 처리 완료된 오류
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 메인 컨텐츠 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {completedErrors.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="bg-gray-100 dark:bg-gray-700 rounded-full p-6">
                <FileText className="w-16 h-16 text-gray-400 dark:text-gray-500" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                처리 완료된 오류가 없습니다
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                접수하신 오류가 처리 완료되면 여기에 표시됩니다.
              </p>
              <Button
                onClick={() => setLocation("/report")}
                data-testid="button-submit-new"
                className="mt-4 bg-[#1E9FF2] hover:bg-[#1890E0]"
              >
                새 오류 접수하기
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                총 {completedErrors.length}건
              </h2>
            </div>
            
            {completedErrors.map((error) => (
              <Card key={error.id} className="p-6 hover:shadow-lg transition-shadow cursor-pointer"
                    onClick={() => setLocation(`/desk/errors/${error.id}`)}
                    data-testid={`card-error-${error.id}`}>
                <div className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          처리완료
                        </Badge>
                        <Badge variant="outline">
                          {error.system}
                        </Badge>
                        <Badge variant="outline">
                          {error.priority}
                        </Badge>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        {error.title}
                      </h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">
                        {error.content}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                      <Calendar className="w-4 h-4" />
                      <span>접수일: {formatDate(error.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>완료일: {formatDate(error.updatedAt)}</span>
                    </div>
                  </div>

                  {error.processingNote && (
                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
                        처리 내용
                      </h4>
                      <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                        {error.processingNote}
                      </p>
                    </div>
                  )}

                  {error.assignedTo && (
                    <div className="pt-2 text-sm text-gray-500 dark:text-gray-400">
                      담당자: {error.assignedTo}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
