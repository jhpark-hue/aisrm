import { useQuery } from "@tanstack/react-query";
import type { User } from "@shared/schema";

export function useAuth(): {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
} {
  const { data: user, isLoading, error } = useQuery<User>({
    queryKey: ["/api/auth/user"],
    retry: (failureCount, error: any) => {
      // 401 에러가 아닐 경우에만 재시도 (최대 2번)
      if (error?.response?.status === 401) return false;
      return failureCount < 2;
    },
    staleTime: 30 * 1000, // 30초간 캐시 유지 (5분 → 30초로 단축)
    gcTime: 5 * 60 * 1000, // 5분간 가비지 컬렉션 방지
    refetchOnMount: true, // 컴포넌트 마운트 시 항상 최신 정보 가져오기
    refetchOnWindowFocus: true, // 브라우저 포커스 시 최신 정보 가져오기
  });

  // ENABLE_AUTH=false일 때는 서버에서 익명 사용자를 반환하므로
  // 프론트엔드에서는 user 데이터를 그대로 사용
  return {
    user: user || null,
    isLoading,
    isAuthenticated: !!user,
  };
}
