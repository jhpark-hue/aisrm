import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ClipboardCheck } from "lucide-react";

export default function DeskLoginPage() {
  const [, setLocation] = useLocation();
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!employeeId || !password) {
      toast({
        title: "입력 오류",
        description: "사번과 비밀번호를 입력해주세요.",
        variant: "destructive",
      });
      return;
    }

    // 사번 숫자 검증
    if (!/^\d+$/.test(employeeId.trim())) {
      toast({
        title: "입력 오류",
        description: "사번은 숫자로만 입력해주세요.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      queryClient.clear();
      
      const data = await apiRequest("/api/desk/login", "POST", { employeeId, password });
      
      await queryClient.invalidateQueries({ queryKey: ["/api/desk/user"] });
      
      toast({
        title: "로그인 성공",
        description: `${data.user.reporterName}님, 환영합니다!`,
      });
      
      setLocation("/desk");
    } catch (error: any) {
      toast({
        title: "로그인 실패",
        description: error.message || "사번 또는 비밀번호가 올바르지 않습니다.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <Card className="w-full max-w-md overflow-hidden shadow-2xl">
        <div className="p-12 bg-white dark:bg-gray-800">
          {/* 헤더 */}
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 bg-[#1E9FF2] rounded-full p-4 shadow-xl w-20 h-20 flex items-center justify-center">
              <ClipboardCheck 
                className="w-12 h-12 text-white" 
                strokeWidth={2}
              />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              신고자 로그인
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              오류 접수 및 처리 현황 확인
            </p>
          </div>

          {/* 로그인 폼 */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="employeeId" className="text-base text-gray-700 dark:text-gray-300">
                사번
              </Label>
              <Input
                id="employeeId"
                data-testid="input-employee-id"
                type="text"
                placeholder="사번을 입력하세요 (숫자만)"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                disabled={isLoading}
                className="h-12 text-base bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-base text-gray-700 dark:text-gray-300">
                비밀번호
              </Label>
              <Input
                id="password"
                data-testid="input-password"
                type="password"
                placeholder="비밀번호를 입력하세요"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                className="h-12 text-base bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
              />
            </div>
            <Button
              type="submit"
              data-testid="button-login"
              className="w-full h-12 text-base font-semibold bg-[#1E9FF2] hover:bg-[#1890E0] text-white rounded-full"
              disabled={isLoading}
            >
              {isLoading ? "로그인 중..." : "로그인"}
            </Button>
          </form>

          {/* 안내 */}
          <div className="mt-8 bg-blue-50 dark:bg-gray-700 rounded-lg p-4 text-center border border-blue-200 dark:border-gray-600">
            <p className="text-sm text-gray-700 dark:text-gray-300">
              처음 이용하시나요?
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              오류 접수 시 입력한 <strong>신고자 이름</strong>과 <strong>사번</strong>으로 자동 등록됩니다.
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              비밀번호는 <strong>사번</strong>과 동일합니다.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
