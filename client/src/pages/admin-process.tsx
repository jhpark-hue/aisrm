import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Paperclip, Monitor, Check, ZoomIn, RefreshCw } from "lucide-react";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { Error as ErrorType } from "@shared/schema";
import { defectTypes, defectGrades } from "@shared/defect-data";
import Footer from "@/components/Footer";
import SlaTimer from "@/components/SlaTimer";

interface AdminProcessProps {
  errorId: string;
}

export default function AdminProcess({ errorId }: AdminProcessProps) {
  const [, setLocation] = useLocation();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [imageLoadErrors, setImageLoadErrors] = useState<Set<number>>(new Set());
  const [selectedDefectType, setSelectedDefectType] = useState<string>("");
  const [selectedDefectGrade, setSelectedDefectGrade] = useState<string>("");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: error, isLoading } = useQuery<ErrorType>({
    queryKey: ['/api/errors', errorId],
    queryFn: async () => {
      return apiRequest(`/api/errors/${errorId}`);
    },
    retry: false,
  });

  useEffect(() => {
    if (error) {
      setSelectedDefectType(error.defectType || "");
      setSelectedDefectGrade(error.defectGrade || "");
    }
  }, [error]);

  const acceptErrorMutation = useMutation({
    mutationFn: async () => {
      const updateData: any = { status: '접수' };
      if (selectedDefectType) {
        updateData.defectType = selectedDefectType;
      }
      if (selectedDefectGrade) {
        updateData.defectGrade = selectedDefectGrade;
      }
      await apiRequest(`/api/errors/${errorId}`, 'PATCH', updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/errors'] });
      toast({
        title: "접수 완료",
        description: "오류가 성공적으로 접수되었습니다.",
      });
      setLocation('/errors');
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다.",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "접수 실패",
        description: "오류 접수에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const reprocessOcrMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/errors/${errorId}/reprocess-ocr`, 'POST', {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/errors', errorId] });
      toast({
        title: "OCR 재처리 완료",
        description: "이미지 OCR 재처리가 완료되었습니다.",
      });
    },
    onError: (error: any) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다.",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "오류",
        description: error.message || "OCR 재처리 중 문제가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleBack = () => {
    setLocation('/errors');
  };

  const handleAccept = () => {
    if (window.confirm("이 오류를 접수하시겠습니까?")) {
      acceptErrorMutation.mutate();
    }
  };

  const handleReprocessOcr = () => {
    if (window.confirm("이 오류의 이미지를 OCR 재처리하시겠습니까?")) {
      reprocessOcrMutation.mutate();
    }
  };

  const formatSystemName = (system: string) => {
    switch(system) {
      case '역무지원': return '역무지원 시스템';
      case '안전관리': return '안전관리 시스템';
      case '시설물관리': return '시설물관리 시스템';
      default: return system;
    }
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case '신청':
        return 'bg-blue-100 text-blue-800';
      case '접수':
        return 'bg-yellow-100 text-yellow-800';
      case '처리중':
        return 'bg-purple-100 text-purple-800';
      case '완료':
        return 'bg-green-100 text-green-800';
      case '보류':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case '긴급':
        return 'bg-red-100 text-red-800';
      case '높음':
        return 'bg-orange-100 text-orange-800';
      case '보통':
        return 'bg-blue-100 text-blue-800';
      case '낮음':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-6xl mx-auto px-4">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-gray-200 rounded w-1/4"></div>
            <div className="h-64 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!error) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-6xl mx-auto px-4">
          <Card>
            <CardContent className="pt-6">
              <p className="text-center text-gray-500">오류를 찾을 수 없습니다.</p>
              <div className="mt-4 flex justify-center">
                <Button onClick={handleBack} variant="outline">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  목록으로
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Parse attachments
  let attachmentsList: string[] = [];
  let originalNamesList: string[] = [];
  
  try {
    if (typeof error.attachments === 'string' && error.attachments) {
      attachmentsList = JSON.parse(error.attachments);
    } else if (Array.isArray(error.attachments)) {
      attachmentsList = error.attachments;
    }
  } catch (e) {
    attachmentsList = [];
  }

  try {
    if (typeof error.originalNames === 'string' && error.originalNames) {
      originalNamesList = JSON.parse(error.originalNames);
    } else if (Array.isArray(error.originalNames)) {
      originalNamesList = error.originalNames;
    }
  } catch (e) {
    originalNamesList = [];
  }

  const currentDefectType = defectTypes.find(type => type.id === error.defectType);
  const currentDefectGrade = defectGrades.find(grade => grade.id === error.defectGrade);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* 헤더 */}
        <div className="mb-6 flex items-center justify-between">
          <Button onClick={handleBack} variant="outline" size="sm" data-testid="button-back">
            <ArrowLeft className="w-4 h-4 mr-2" />
            목록으로
          </Button>
          <div className="flex items-center gap-2">
            <Badge className={getStatusColor(error.status)} data-testid="badge-status">
              {error.status}
            </Badge>
            <Badge className={getPriorityColor(error.priority)} data-testid="badge-priority">
              {error.priority}
            </Badge>
          </div>
        </div>

        {/* 오류 정보 */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Monitor className="w-5 h-5 text-gray-500" />
                  <span className="text-sm text-gray-500">{formatSystemName(error.system)}</span>
                </div>
                <CardTitle className="text-2xl" data-testid="text-title">{error.title}</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 기본 정보 */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-500">접수자:</span>
                <span className="ml-2 font-medium" data-testid="text-reporter">
                  {error.reporterName || error.reporterId}
                  {error.employeeId && ` (${error.employeeId})`}
                </span>
              </div>
              <div>
                <span className="text-gray-500">등록일:</span>
                <span className="ml-2" data-testid="text-created">
                  {error.createdAt ? new Date(error.createdAt * 1000).toLocaleString('ko-KR', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'Asia/Seoul'
                  }) : '-'}
                </span>
              </div>
              {currentDefectType && (
                <div>
                  <span className="text-gray-500">결함 유형:</span>
                  <span className="ml-2 font-medium" data-testid="text-defect-type">{currentDefectType.name}</span>
                </div>
              )}
              {currentDefectGrade && (
                <div>
                  <span className="text-gray-500">결함 등급:</span>
                  <span className="ml-2 font-medium" data-testid="text-defect-grade">{currentDefectGrade.name}</span>
                </div>
              )}
            </div>

            {/* 오류 내용 */}
            <div>
              <h3 className="font-medium mb-2">오류 내용</h3>
              <div className="p-4 bg-gray-50 rounded-lg whitespace-pre-wrap" data-testid="text-content">
                {error.content}
              </div>
            </div>

            {/* 첨부파일 */}
            {attachmentsList.length > 0 && (
              <div>
                <h3 className="font-medium mb-2 flex items-center gap-2">
                  <Paperclip className="w-4 h-4" />
                  첨부파일 ({attachmentsList.length})
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {attachmentsList.map((attachment, index) => {
                    const originalName = originalNamesList[index] || `첨부파일 ${index + 1}`;
                    const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(attachment);
                    const hasError = imageLoadErrors.has(index);
                    
                    return (
                      <div key={index} className="relative group">
                        {isImage && !hasError ? (
                          <div className="relative">
                            <img
                              src={attachment.startsWith('/uploads/') ? attachment : `/uploads/${attachment}`}
                              alt={originalName}
                              className="w-full h-32 object-cover rounded-lg border border-gray-200"
                              onError={() => {
                                setImageLoadErrors(prev => new Set(prev).add(index));
                              }}
                            />
                            <button
                              onClick={() => {
                                setCurrentImageIndex(index);
                                setIsImageModalOpen(true);
                              }}
                              className="absolute inset-0 bg-black bg-opacity-0 hover:bg-opacity-30 transition-all rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100"
                            >
                              <ZoomIn className="w-6 h-6 text-white" />
                            </button>
                          </div>
                        ) : (
                          <div className="h-32 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center">
                            <Paperclip className="w-8 h-8 text-gray-400" />
                          </div>
                        )}
                        <a
                          href={attachment.startsWith('/uploads/') ? attachment : `/uploads/${attachment}`}
                          download={originalName}
                          className="mt-2 text-sm text-blue-600 hover:underline block truncate"
                          title={originalName}
                          data-testid={`link-attachment-${index}`}
                        >
                          {originalName}
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 결함 유형 및 등급 선택 */}
            {error.status === '신청' && (
              <div className="pt-4 border-t">
                <h3 className="font-medium mb-4">결함 분류</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      결함 유형
                    </label>
                    <Select value={selectedDefectType} onValueChange={setSelectedDefectType} data-testid="select-defect-type">
                      <SelectTrigger>
                        <SelectValue placeholder="결함 유형 선택" />
                      </SelectTrigger>
                      <SelectContent>
                        {defectTypes.map((type) => (
                          <SelectItem key={type.id} value={type.id}>
                            {type.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      결함 등급
                    </label>
                    <Select value={selectedDefectGrade} onValueChange={setSelectedDefectGrade} data-testid="select-defect-grade">
                      <SelectTrigger>
                        <SelectValue placeholder="결함 등급 선택" />
                      </SelectTrigger>
                      <SelectContent>
                        {defectGrades.map((grade) => (
                          <SelectItem key={grade.id} value={grade.id}>
                            {grade.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* 접수 버튼 */}
            <div className="pt-4 border-t space-y-2">
              <Button
                onClick={handleAccept}
                disabled={acceptErrorMutation.isPending || error.status !== '신청'}
                className="w-full"
                data-testid="button-accept"
              >
                <Check className="w-4 h-4 mr-2" />
                {error.status === '신청' ? '접수' : '접수 완료됨'}
              </Button>
              {error.status !== '신청' && (
                <p className="text-sm text-gray-500 text-center mt-2">
                  이미 접수된 오류입니다.
                </p>
              )}
              {attachmentsList.length > 0 && (
                <Button
                  onClick={handleReprocessOcr}
                  disabled={reprocessOcrMutation.isPending}
                  variant="outline"
                  className="w-full"
                  data-testid="button-reprocess-ocr"
                >
                  {reprocessOcrMutation.isPending ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      OCR 재처리 중...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      이미지 OCR 재처리
                    </>
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* SLA 타이머 */}
        <SlaTimer errorId={errorId} />
      </div>

      {/* 이미지 모달 */}
      {isImageModalOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4"
          onClick={() => setIsImageModalOpen(false)}
        >
          <div className="relative max-w-6xl max-h-full">
            <img
              src={attachmentsList[currentImageIndex].startsWith('/uploads/') 
                ? attachmentsList[currentImageIndex] 
                : `/uploads/${attachmentsList[currentImageIndex]}`}
              alt={originalNamesList[currentImageIndex]}
              className="max-w-full max-h-[90vh] object-contain"
              onClick={(e) => e.stopPropagation()}
            />
            <button
              onClick={() => setIsImageModalOpen(false)}
              className="absolute top-4 right-4 bg-white rounded-full p-2 hover:bg-gray-100"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <Footer className="" />
    </div>
  );
}
