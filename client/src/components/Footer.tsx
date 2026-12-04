import { APP_VERSION, appConfig } from "@/config/app";

interface FooterProps {
  className?: string;
}

export default function Footer({ className = "" }: FooterProps) {
  return (
    <footer className={`bg-gray-50 border-t border-gray-200 py-6 ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between space-y-4 md:space-y-0">
          {/* 로고 및 버전 정보 */}
          <div className="flex items-center space-x-4">
            <div className="h-12 w-12 rounded-full flex items-center justify-center overflow-hidden">
              <img
                src="/ai-error-system-logo.png"
                alt="AI 기반 오류 접수 시스템 로고"
                className="h-full w-full object-contain"
                data-testid="img-aers-logo"
              />
            </div>
            <div className="text-center md:text-left">
              <h3 className="text-lg font-semibold text-gray-900" data-testid="text-app-name">
                {appConfig.shortName}
              </h3>
              <p className="text-sm text-gray-600" data-testid="text-version">
                Version {APP_VERSION}
              </p>
            </div>
          </div>

          {/* 시스템 설명 */}
          <div className="text-center md:text-right max-w-md">
            <p className="text-sm text-gray-700 font-medium mb-1" data-testid="text-description">
              {appConfig.description}
            </p>
            <div className="text-xs text-gray-500 space-y-1">
              <div className="flex flex-wrap justify-center md:justify-end gap-2">
                <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full" data-testid="feature-ai-generation">
                  AI 자동 제목 생성
                </span>
                <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full" data-testid="feature-koclip">
                  KoCLIP 시스템 분류
                </span>
                <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded-full" data-testid="feature-auto-upload">
                  처리 이미지 자동 업로드
                </span>
              </div>
              <p className="mt-2" data-testid="text-copyright">
                 © 2025 AI 기반 오류 접수 시스템. All rights reserved.
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}