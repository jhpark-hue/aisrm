// API 설정 - 서버 통신용
export const API_CONFIG = {
  // 배포 환경에서는 실제 서버 URL 사용
  BASE_URL: import.meta.env.PROD 
    ? (import.meta.env.VITE_API_URL || window.location.origin)
    : '',
  
  // API 엔드포인트
  ENDPOINTS: {
    // 인증
    AUTH_USER: '/api/auth/user',
    
    // 오류 관리
    ERRORS: '/api/errors',
    ERROR_GENERATE_TITLE: '/api/errors/generate-title',
    ERROR_ANALYZE_SYSTEM: '/api/errors/analyze-system',
    ERROR_ANALYZE_IMAGE: '/api/errors/analyze-image',
    ERROR_AUTOMATED_TEST: '/api/errors/automated-test',
    ERROR_EXPORT_CSV: '/api/errors/export',
    
    // 통계 및 분석
    STATS_ERRORS: '/api/stats/errors',
    STATS_WEEKLY: '/api/stats/weekly',
    STATS_CATEGORIES: '/api/stats/categories',
    ANALYZE_TRENDS: '/api/analyze/trends',
    ANALYZE_PATTERNS: '/api/analyze/patterns',
    ANALYZE_ANOMALIES: '/api/analyze/anomalies',
    ANALYZE_ROOTCAUSE: '/api/analyze/rootcause',
    
    // 파일 업로드
    UPLOADS: '/uploads'
  },
  
  // 요청 설정
  REQUEST_CONFIG: {
    timeout: 30000, // 30초
    credentials: 'include' as RequestCredentials,
    headers: {
      'Content-Type': 'application/json',
    }
  }
};

// API URL 생성 헬퍼 함수
export function getApiUrl(endpoint: string): string {
  return `${API_CONFIG.BASE_URL}${endpoint}`;
}

// 환경별 설정
export const ENV_CONFIG = {
  isDevelopment: import.meta.env.DEV,
  isProduction: import.meta.env.PROD,
  apiUrl: import.meta.env.VITE_API_URL,
  version: '1.2.1'
};