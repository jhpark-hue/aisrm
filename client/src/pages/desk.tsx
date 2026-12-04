import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ClipboardPlus, CheckCircle, LogOut, User, List } from "lucide-react";
import type { DeskUser } from "@shared/schema";

export default function DeskPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Desk 사용자 정보 조회
  const { data: deskUser, isLoading } = useQuery<DeskUser>({
    queryKey: ["/api/desk/user"],
    retry: false,
  });

  // 로그인하지 않은 경우 로그인 페이지로 리다이렉트
  if (!isLoading && !deskUser) {
    setLocation("/desk-login");
    return null;
  }

  const handleLogout = async () => {
    try {
      await apiRequest("/api/desk/logout", "POST");
      queryClient.clear();
      toast({
        title: "로그아웃 완료",
        description: "안전하게 로그아웃되었습니다.",
      });
      setLocation("/desk-login");
    } catch (error) {
      toast({
        title: "오류",
        description: "로그아웃 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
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
              <div className="bg-[#1E9FF2] rounded-lg p-2">
                <User className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                  신고자 업무센터
                </h1>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {deskUser?.reporterName}님 환영합니다 (사번: {deskUser?.employeeId})
                </p>
              </div>
            </div>
            <Button
              onClick={handleLogout}
              variant="outline"
              data-testid="button-logout"
              className="flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              로그아웃
            </Button>
          </div>
        </div>
      </header>

      {/* 메인 컨텐츠 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* 오류 접수 카드 */}
          <Card className="p-8 hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => setLocation("/report")}
                data-testid="card-error-submit">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="bg-[#1E9FF2] rounded-full p-6">
                <ClipboardPlus className="w-16 h-16 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                오류 접수
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                새로운 오류를 접수합니다
              </p>
              <Button 
                className="w-full bg-[#1E9FF2] hover:bg-[#1890E0] text-white"
                data-testid="button-submit-error"
              >
                오류 접수하기
              </Button>
            </div>
          </Card>

          {/* 내 신청 내역 카드 */}
          <Card className="p-8 hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => setLocation("/desk/my-errors")}
                data-testid="card-my-errors">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="bg-orange-500 rounded-full p-6">
                <List className="w-16 h-16 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                내 신청 내역
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                신청한 모든 오류를 확인합니다
              </p>
              <Button 
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                data-testid="button-view-my-errors"
              >
                신청 내역 보기
              </Button>
            </div>
          </Card>

          {/* 처리 완료 조회 카드 */}
          <Card className="p-8 hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => setLocation("/desk/completed")}
                data-testid="card-completed-errors">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="bg-green-500 rounded-full p-6">
                <CheckCircle className="w-16 h-16 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                처리 완료
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                처리 완료된 오류를 확인합니다
              </p>
              <Button 
                className="w-full bg-green-500 hover:bg-green-600 text-white"
                data-testid="button-view-completed"
              >
                처리 완료 보기
              </Button>
            </div>
          </Card>
        </div>

        {/* 안내 정보 */}
        <div className="mt-8 bg-blue-50 dark:bg-gray-800 rounded-lg p-6 border border-blue-200 dark:border-gray-700">
          <h3 className="font-semibold text-lg text-gray-900 dark:text-white mb-3">
            📋 이용 안내
          </h3>
          <ul className="space-y-2 text-sm text-gray-700 dark:text-gray-300">
            <li>• <strong>오류 접수:</strong> 새로운 오류를 신고하고 처리를 요청할 수 있습니다.</li>
            <li>• <strong>내 신청 내역:</strong> 접수한 모든 오류의 처리 현황을 확인할 수 있습니다.</li>
            <li>• <strong>처리 완료:</strong> 접수한 오류의 처리 완료 내역을 확인할 수 있습니다.</li>
            <li>• 오류 접수 시 사진, 스크린샷 등을 첨부하면 더 빠른 처리가 가능합니다.</li>
          </ul>
        </div>
      </main>
    </div>
  );
}
