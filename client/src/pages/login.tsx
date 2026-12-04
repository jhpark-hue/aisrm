import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ClipboardPlus, ExternalLink, Megaphone } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { Announcement } from "@shared/schema";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // 활성 공지사항 가져오기
  const { data: announcementsResponse } = useQuery<{success: boolean; data: Announcement[]}>({
    queryKey: ["/api/announcements/active"],
    staleTime: 5 * 60 * 1000, // 5분
  });
  
  const announcements = announcementsResponse?.data || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username || !password) {
      toast({
        title: "입력 오류",
        description: "아이디와 비밀번호를 입력해주세요.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // 로그인 전 캐시 초기화 (이전 세션 정보 제거)
      queryClient.clear();
      
      const data = await apiRequest("/api/auth/login", "POST", { username, password });
      
      // 로그인 성공 후 사용자 정보 캐시 무효화 (새 세션 정보로 갱신)
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      toast({
        title: "로그인 성공",
        description: `${data.user.username}님, 환영합니다!`,
      });
      
      // 역할에 따라 페이지 이동
      if (data.user.role === "admin" || data.user.role === "manager") {
        setLocation("/errors");
      } else {
        setLocation("/my-errors");
      }
    } catch (error: any) {
      toast({
        title: "로그인 실패",
        description: error.message || "아이디 또는 비밀번호가 올바르지 않습니다.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <Card className="w-full max-w-6xl overflow-hidden shadow-2xl">
        <div className="grid md:grid-cols-2 gap-0">
          {/* 왼쪽 패널 - 로고 및 시스템 정보 */}
          <div className="bg-[#1E9FF2] p-16 flex flex-col items-center justify-center text-white relative overflow-hidden">
            {/* 배경 장식 */}
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-10 left-10 w-32 h-32 bg-white rounded-full blur-3xl"></div>
              <div className="absolute bottom-20 right-10 w-40 h-40 bg-white rounded-full blur-3xl"></div>
            </div>
            
            <div className="relative z-10 space-y-8 text-center">
              {/* 로고 */}
              <div className="mx-auto mb-6 bg-white rounded-full p-6 shadow-xl w-48 h-48 flex items-center justify-center">
                <img
                  src="/ai-error-system-logo.png"
                  alt="AI 기반 오류 접수 시스템 로고"
                  className="w-full h-full object-contain"
                />
              </div>
              
              {/* 제목 */}
              <div>
                <h1 className="text-4xl font-bold tracking-tight mb-4">
                  AI 기반 오류 접수 시스템
                </h1>
                <p className="text-xl text-blue-50">
                  AI 기반 오류 분류 및 처리 시스템
                </p>
              </div>

              {/* 기능 목록 */}
              <div className="text-left space-y-3 max-w-sm mx-auto pt-6">
                <div className="flex items-start gap-2 group">
                  <span className="text-blue-100">•</span>
                  <span className="text-blue-50 flex-1">AI 자동 오류 접수 지원</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => window.open('/report', '_blank')}
                      className="text-white hover:text-blue-100 transition-colors cursor-pointer bg-white/10 hover:bg-white/20 rounded-full p-1.5"
                      title="새창으로 열기"
                      data-testid="button-open-report-newtab"
                    >
                      <ClipboardPlus className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => window.open('/report', 'errorReport', 'width=1200,height=900,scrollbars=yes,resizable=yes')}
                      className="text-white hover:text-blue-100 transition-colors cursor-pointer bg-white/10 hover:bg-white/20 rounded-full p-1.5"
                      title="팝업으로 열기"
                      data-testid="button-open-report-popup"
                    >
                      <ExternalLink className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-blue-100">•</span>
                  <span className="text-blue-50">실시간 오류 처리</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-blue-100">•</span>
                  <span className="text-blue-50">개선사항 총괄 관리</span>
                </div>
              </div>
            </div>
          </div>

          {/* 오른쪽 패널 - 로그인 폼 */}
          <div className="p-16 bg-gray-50 dark:bg-gray-800 flex items-center justify-center">
            <div className="w-full max-w-md space-y-8">
              {/* 헤더 */}
              <div>
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                  로그인
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  시스템에 로그인하여 시스템 개선관리를 하세요
                </p>
              </div>

              {/* 로그인 폼 */}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="username" className="text-base text-gray-700 dark:text-gray-300">
                    아이디
                  </Label>
                  <Input
                    id="username"
                    data-testid="input-username"
                    type="text"
                    placeholder="아이디를 입력하세요"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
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

              {/* SSO 로그인 옵션 (주석 처리됨 - 필요 시 활성화)
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-gray-300 dark:border-gray-600" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-4 bg-gray-50 dark:bg-gray-800 text-gray-500">또는</span>
                </div>
              </div>

              <div className="space-y-3">
                {/* SAML 로그인 버튼
                <Button
                  type="button"
                  onClick={() => window.location.href = '/auth/saml/login'}
                  className="w-full h-12 text-base font-medium bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 rounded-lg"
                  data-testid="button-saml-login"
                >
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm0 14a6 6 0 110-12 6 6 0 010 12z"/>
                  </svg>
                  SAML 로그인
                </Button>
                
                {/* OAuth 2.0 로그인 버튼
                <Button
                  type="button"
                  onClick={() => window.location.href = '/auth/oauth2/login'}
                  className="w-full h-12 text-base font-medium bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 rounded-lg"
                  data-testid="button-oauth2-login"
                >
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm0 14a6 6 0 110-12 6 6 0 010 12z"/>
                  </svg>
                  OAuth 2.0 로그인
                </Button>

                {/* OpenID Connect 로그인 버튼
                <Button
                  type="button"
                  onClick={() => window.location.href = '/auth/oidc/login'}
                  className="w-full h-12 text-base font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                  data-testid="button-oidc-login"
                >
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm0 14a6 6 0 110-12 6 6 0 010 12z"/>
                  </svg>
                  통합 SSO 로그인
                </Button>
              </div>
              */}

              {/* 안내 공지사항 */}
              <div className="bg-blue-50 dark:bg-gray-700 rounded-lg p-6 text-center border border-blue-200 dark:border-gray-600">
                <h3 className="font-semibold text-lg text-gray-900 dark:text-white mb-3 flex items-center justify-center gap-2">
                  <Megaphone className="w-5 h-5" />
                  안내 공지사항
                </h3>
                <div className="space-y-3 text-sm text-gray-700 dark:text-gray-300">
                  {announcements && announcements.length > 0 ? (
                    announcements.map((announcement) => (
                      <div 
                        key={announcement.id} 
                        className="p-3 bg-white dark:bg-gray-800 rounded-md border border-blue-100 dark:border-gray-600 text-left"
                      >
                        <h4 className="font-medium text-gray-900 dark:text-white mb-1">
                          {announcement.title}
                        </h4>
                        <p className="text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                          {announcement.content}
                        </p>
                      </div>
                    ))
                  ) : (
                    <>
                      <p>시스템 계정은 관리자에게 문의하시기 바랍니다.</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
                        계정이 없으신 경우, 우측 상단 메뉴를 통해 오류 접수가 가능합니다.
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
