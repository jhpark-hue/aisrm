import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Calendar, User, Monitor, FileText, Image as ImageIcon } from "lucide-react";
import type { Error as ErrorType, DeskUser } from "@shared/schema";

interface DeskErrorDetailProps {
  errorId: string;
}

export default function DeskErrorDetail({ errorId }: DeskErrorDetailProps) {
  const [, setLocation] = useLocation();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);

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

  const { data: error, isLoading } = useQuery<ErrorType>({
    queryKey: ['/api/desk/errors', errorId],
    queryFn: async () => {
      return apiRequest(`/api/desk/errors/${errorId}`);
    },
    retry: false,
    enabled: !!deskUser,
  });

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

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      "신청": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
      "접수": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
      "처리중": "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
      "보류": "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
      "완료": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      "긴급": "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
      "높음": "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
      "보통": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
      "낮음": "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
    };
    return colors[priority] || "bg-gray-100 text-gray-800";
  };

  // 첨부파일 파싱
  const parseAttachments = (attachments: string | null | undefined) => {
    if (!attachments) return [];
    try {
      const parsed = JSON.parse(attachments);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  // 이미지 경로 생성
  const getImageSrc = (filename: string) => {
    if (!filename) return '/uploads/placeholder.png';
    // filename이 이미 전체 경로인 경우 그대로 사용, 아니면 /uploads/ prefix 추가
    return filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`;
  };

  // attachments 필드에서 이미지 파일 목록 가져오기
  const attachmentsList = parseAttachments(error?.attachments);
  const images = attachmentsList.map((filename: string) => ({ filename }));

  if (userLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-gray-600 dark:text-gray-400">로딩 중...</div>
      </div>
    );
  }

  if (!error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <Card className="p-8">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              오류를 찾을 수 없습니다
            </h2>
            <Button onClick={() => setLocation("/desk")} className="mt-4">
              돌아가기
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 헤더 */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-3">
            <Button
              onClick={() => setLocation("/desk/my-errors")}
              variant="ghost"
              size="sm"
              data-testid="button-back"
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              뒤로
            </Button>
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                오류 상세 정보
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                신청하신 오류의 처리 현황을 확인할 수 있습니다
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* 메인 컨텐츠 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          {/* 기본 정보 */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge className={getStatusColor(error.status)}>
                      {error.status}
                    </Badge>
                    <Badge className={getPriorityColor(error.priority)}>
                      {error.priority}
                    </Badge>
                  </div>
                  <CardTitle className="text-2xl">{error.title}</CardTitle>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-1">
                  <FileText className="w-4 h-4 mr-1" />
                  오류 내용
                </div>
                <div className="text-gray-900 dark:text-white whitespace-pre-wrap bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  {error.content}
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                <div>
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-1">
                    <Calendar className="w-4 h-4 mr-1" />
                    신청일
                  </div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                    {formatDate(error.createdAt)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-1">
                    <Monitor className="w-4 h-4 mr-1" />
                    시스템
                  </div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                    {error.system}
                  </div>
                </div>
                <div>
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-1">
                    <User className="w-4 h-4 mr-1" />
                    담당자
                  </div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                    {error.assignedTo || "미배정"}
                  </div>
                </div>
                {error.expectedCompletionDate && (
                  <div>
                    <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-1">
                      <Calendar className="w-4 h-4 mr-1" />
                      완료 예정일
                    </div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {formatDate(error.expectedCompletionDate)}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 첨부 이미지 */}
          {images.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="w-5 h-5" />
                  첨부 이미지 ({images.length}장)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {images.map((img: any, index: number) => (
                    <div
                      key={index}
                      className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => {
                        setCurrentImageIndex(index);
                        setIsImageModalOpen(true);
                      }}
                      data-testid={`image-thumbnail-${index}`}
                    >
                      <img
                        src={getImageSrc(img.filename)}
                        alt={`첨부 이미지 ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 처리 내용 */}
          {error.processingNote && (
            <Card>
              <CardHeader>
                <CardTitle>처리 내용</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-gray-900 dark:text-white whitespace-pre-wrap bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
                  {error.processingNote}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* 이미지 모달 */}
      {isImageModalOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4"
          onClick={() => setIsImageModalOpen(false)}
          data-testid="image-modal"
        >
          <div className="relative max-w-7xl max-h-[90vh] w-full">
            <img
              src={getImageSrc(images[currentImageIndex]?.filename)}
              alt={`이미지 ${currentImageIndex + 1}`}
              className="max-w-full max-h-[90vh] mx-auto object-contain"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-75 text-white px-4 py-2 rounded-full">
              {currentImageIndex + 1} / {images.length}
            </div>
            {currentImageIndex > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-black bg-opacity-50 hover:bg-opacity-75 text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentImageIndex(currentImageIndex - 1);
                }}
                data-testid="button-prev-image"
              >
                <ArrowLeft className="w-6 h-6" />
              </Button>
            )}
            {currentImageIndex < images.length - 1 && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-black bg-opacity-50 hover:bg-opacity-75 text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentImageIndex(currentImageIndex + 1);
                }}
                data-testid="button-next-image"
              >
                <ArrowLeft className="w-6 h-6 rotate-180" />
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
