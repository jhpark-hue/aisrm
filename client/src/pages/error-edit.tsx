import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { ArrowLeft, ArrowRight, ChevronLeft, Save, Paperclip, Calendar, User, Monitor, Brain, Loader2, X, ZoomIn, Upload, FileImage, Check, ChevronDown, ChevronUp } from "lucide-react";
import { isUnauthorizedError } from "@/lib/authUtils";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import type { Error as ErrorType } from "@shared/schema";
import { defectTypes, defectGrades } from "@shared/defect-data";
import Footer from "@/components/Footer";
import Comments from "@/components/Comments";
import { useAuth } from "@/hooks/useAuth";
import {
  isImageFile,
  isReadableImage,
  showUnreadableImageAlert,
} from "@/lib/image-file-validation";

interface ErrorEditProps {
  errorId: string;
}

export default function ErrorEdit({ errorId }: ErrorEditProps) {
  const [, setLocation] = useLocation();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [processingNote, setProcessingNote] = useState("");
  const [status, setStatus] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [expectedCompletionDate, setExpectedCompletionDate] = useState<Date | undefined>(undefined);
  const [imageAnalysis, setImageAnalysis] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [imageLoadErrors, setImageLoadErrors] = useState<Set<number>>(new Set());
  
  // 처리 이미지 관련 상태
  const [processingImages, setProcessingImages] = useState<File[]>([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isDragOverProcessing, setIsDragOverProcessing] = useState(false);
  
  // 시스템 상세 정보 표시/숨김 상태
  const [isSystemDetailsVisible, setIsSystemDetailsVisible] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: error, isLoading } = useQuery<ErrorType>({
    queryKey: ['/api/errors', errorId],
    queryFn: async () => {
      return apiRequest(`/api/errors/${errorId}`);
    },
    retry: false,
  });

  useEffect(() => {
    if (error) {
      setStatus(error.status);
      // 기존 처리 내용이 있으면 초기값으로 설정
      setProcessingNote(error.processingNote || "");
      setAssignedTo(error.assignedTo || "");
      // Unix timestamp를 Date 객체로 변환
      if (error.expectedCompletionDate) {
        setExpectedCompletionDate(new Date(error.expectedCompletionDate * 1000));
      }
    }
  }, [error]);

  const updateErrorMutation = useMutation({
    mutationFn: async ({ status, processingNote, assignedTo, expectedCompletionDate, shouldRedirect }: { status: string; processingNote?: string; assignedTo?: string; expectedCompletionDate?: number; shouldRedirect?: boolean }) => {
      const updateData: any = { status };
      if (processingNote !== undefined) {
        updateData.processingNote = processingNote;
      }
      if (assignedTo) {
        updateData.assignedTo = assignedTo;
      }
      if (expectedCompletionDate) {
        updateData.expectedCompletionDate = expectedCompletionDate;
      }
      const result = await apiRequest(`/api/errors/${errorId}`, 'PATCH', updateData);
      return { ...result, shouldRedirect };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/errors', errorId] });
      toast({
        title: "저장 완료",
        description: "오류 처리 내용이 성공적으로 저장되었습니다.",
      });
      if (data.shouldRedirect) {
        // 사용자 role에 따라 다른 페이지로 이동
        const redirectPath = user?.role === 'admin' ? '/errors' : '/my-errors';
        setLocation(redirectPath);
      }
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다. 다시 로그인하겠습니다...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "저장 실패",
        description: "오류 처리 내용 저장에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteErrorMutation = useMutation({
    mutationFn: async () => {
      await apiRequest(`/api/errors/${errorId}`, 'DELETE');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats/errors'] });
      toast({
        title: "삭제 완료",
        description: "오류가 성공적으로 삭제되었습니다.",
      });
      // 사용자 role에 따라 다른 페이지로 이동
      const redirectPath = user?.role === 'admin' ? '/errors' : '/my-errors';
      setLocation(redirectPath);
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
        title: "삭제 실패",
        description: "오류 삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleBack = () => {
    // 사용자 role에 따라 다른 페이지로 이동
    const redirectPath = user?.role === 'admin' ? '/errors' : '/my-errors';
    setLocation(redirectPath);
  };

  const handleSave = async (action: string) => {
    // "삭제" 액션 처리
    if (action === "삭제") {
      if (window.confirm("정말 이 오류를 삭제하시겠습니까?")) {
        deleteErrorMutation.mutate();
      }
      return;
    }
    
    // "접수" 또는 "보류" 액션 처리 (신청 상태에서 상태만 변경)
    if (action === "접수" || action === "보류") {
      updateErrorMutation.mutate({ 
        status: action,
        assignedTo: assignedTo.trim() || undefined,
        shouldRedirect: true,
      });
      return;
    }
    
    // 처리 이미지가 있는 경우 먼저 업로드
    if (processingImages.length > 0) {
      try {
        setIsUploadingImages(true);
        await uploadProcessingImages(false); // showToast = false로 설정
      } catch (error) {
        if (isUnauthorizedError(error as Error)) {
          toast({
            title: "인증 오류",
            description: "로그인이 필요합니다. 다시 로그인하겠습니다...",
            variant: "destructive",
          });
          setTimeout(() => {
            window.location.href = "/api/login";
          }, 500);
          setIsUploadingImages(false);
          return;
        }
        toast({
          title: "이미지 업로드 실패", 
          description: "처리 이미지 업로드에 실패했습니다. 다시 시도해주세요.",
          variant: "destructive",
        });
        setIsUploadingImages(false);
        return; // 이미지 업로드 실패 시 저장을 중단
      }
      setIsUploadingImages(false);
    }
    
    const finalNote = processingNote.trim() || `${action}: 처리 완료`;
    
    let finalStatus = status;
    if (action === "완료") {
      finalStatus = "완료";
    } else if (action === "임시저장") {
      finalStatus = "처리중";
    } else if (action === "저장") {
      // 처리 내용을 저장하면 자동으로 완료 상태로 변경
      finalStatus = "완료";
    }
    
    // Date를 Unix timestamp로 변환
    const expectedCompletionTimestamp = expectedCompletionDate 
      ? Math.floor(expectedCompletionDate.getTime() / 1000) 
      : undefined;
    
    // 임시저장은 페이지에 머물고, 완료는 대시보드로 이동
    const shouldRedirect = action !== "임시저장";
    
    updateErrorMutation.mutate({ 
      status: finalStatus, 
      processingNote: finalNote,
      assignedTo: assignedTo.trim() || undefined,
      expectedCompletionDate: expectedCompletionTimestamp,
      shouldRedirect,
    });
  };

  const formatSystemName = (system: string) => {
    const systemMap: { [key: string]: string } = {
      '역무지원': '🚉 역무지원',
      '열차운행': '🚆 열차운행',
      '시설관리': '🏢 시설관리',
      '보안시스템': '🔒 보안시스템',
      '승객서비스': '👥 승객서비스',
      '기타': '📋 기타'
    };
    return systemMap[system] || system;
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case '높음':
        return 'bg-red-500 hover:bg-red-600';
      case '보통':
        return 'bg-yellow-500 hover:bg-yellow-600';
      case '낮음':
        return 'bg-green-500 hover:bg-green-600';
      default:
        return 'bg-gray-500 hover:bg-gray-600';
    }
  };

  const handleImageError = (index: number) => {
    setImageLoadErrors(prev => new Set(Array.from(prev).concat(index)));
  };

  const nextImage = () => {
    if (currentImageIndex < attachments.length - 1) {
      setCurrentImageIndex(currentImageIndex + 1);
      setImageAnalysis(""); // Clear analysis when switching images
    }
  };

  const prevImage = () => {
    if (currentImageIndex > 0) {
      setCurrentImageIndex(currentImageIndex - 1);
      setImageAnalysis(""); // Clear analysis when switching images
    }
  };

  const getImageSrc = (filename: string) => {
    if (!filename) return '/uploads/placeholder.png';
    // filename이 이미 전체 경로인 경우 그대로 사용, 아니면 /uploads/ prefix 추가
    return filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`;
  };

  const handleAnalyzeImage = async () => {
    if (!hasAttachments || isAnalyzing) return;

    setIsAnalyzing(true);
    try {
      const currentImage = attachments[currentImageIndex];
      const imagePath = currentImage.startsWith('/uploads/') ? currentImage : `/uploads/${currentImage}`;
      
      const response = await apiRequest('/api/errors/analyze-image', 'POST', {
        imagePath: imagePath
      });
      
      setImageAnalysis(response.analysis || "분석 결과를 가져올 수 없습니다.");
      toast({
        title: "분석 완료",
        description: "AI가 오류 통계를 성공적으로 분석했습니다.",
      });
    } catch (error) {
      if (isUnauthorizedError(error as Error)) {
        toast({
          title: "인증 오류",
          description: "로그인이 필요합니다. 다시 로그인하겠습니다...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      if (process.env.NODE_ENV === 'development') {
        console.error('Error analyzing image:', error);
      }
      toast({
        title: "분석 실패",
        description: "오류 통계 분석 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 처리 이미지 업로드 관련 함수들
  const addProcessingImages = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(file => {
      const isValidType = isImageFile(file);
      const isValidSize = file.size <= 10 * 1024 * 1024;
      return isValidType && isValidSize;
    });

    if (validFiles.length !== fileArray.length) {
      toast({
        title: "파일 업로드 실패",
        description: "이미지 파일만 업로드 가능하며, 최대 크기는 10MB입니다.",
        variant: "destructive",
      });
    }

    const readability = await Promise.all(
      validFiles.map(async (file) => ({
        file,
        readable: await isReadableImage(file),
      })),
    );
    const unreadableFiles = readability
      .filter(({ readable }) => !readable)
      .map(({ file }) => file);
    const readableFiles = readability
      .filter(({ readable }) => readable)
      .map(({ file }) => file);

    if (unreadableFiles.length > 0) {
      showUnreadableImageAlert(unreadableFiles);
    }

    if (readableFiles.length > 0) {
      setProcessingImages(prev => [...prev, ...readableFiles]);
    }
  };

  const handleProcessingImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      void addProcessingImages(files);
    }
    event.target.value = "";
  };

  const handleDragOverProcessing = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverProcessing(true);
  };

  const handleDragLeaveProcessing = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverProcessing(false);
  };

  const handleDropProcessing = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverProcessing(false);
    
    const files = e.dataTransfer.files;
    if (files) {
      void addProcessingImages(files);
    }
  };

  const removeProcessingImage = (index: number) => {
    setProcessingImages(prev => prev.filter((_, i) => i !== index));
  };

  const uploadProcessingImages = async (showToast: boolean = true) => {
    if (processingImages.length === 0) return;
    
    const formData = new FormData();
    processingImages.forEach((file) => {
      formData.append('processingImages', file);
    });
    
    // FormData는 fetch를 직접 사용해야 함 (Content-Type을 자동으로 설정)
    const response = await fetch(`/api/errors/${errorId}/processing-images`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Upload failed');
    }
    
    const result = await response.json();
    
    if (showToast) {
      toast({
        title: "이미지 업로드 완료",
        description: `${processingImages.length}개의 이미지가 성공적으로 업로드되었습니다.`,
      });
    }
    
    // 업로드 후 상태 초기화 및 데이터 새로고침
    setProcessingImages([]);
    queryClient.invalidateQueries({ queryKey: ['/api/errors', errorId] });
    
    return result;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">오류를 찾을 수 없습니다</h1>
          <Button onClick={handleBack}>
            <ChevronLeft className="w-4 h-4 mr-2" />
            목록으로 돌아가기
          </Button>
        </div>
      </div>
    );
  }

  // attachments가 문자열인 경우 JSON 파싱, 배열인 경우 그대로 사용
  let attachments: string[] = [];
  try {
    if (typeof error.attachments === 'string' && error.attachments) {
      attachments = JSON.parse(error.attachments);
    } else if (Array.isArray(error.attachments)) {
      attachments = error.attachments;
    }
  } catch (e) {
    attachments = [];
  }
  
  const hasAttachments = attachments && attachments.length > 0;

  // processingImages 파싱 (오류 처리 완료 시 첨부한 이미지)
  let processingImagesArray: string[] = [];
  let processingImageNamesArray: string[] = [];
  try {
    if (typeof error.processingImages === 'string' && error.processingImages) {
      processingImagesArray = JSON.parse(error.processingImages);
    } else if (Array.isArray(error.processingImages)) {
      processingImagesArray = error.processingImages;
    }
    
    if (typeof error.processingImageNames === 'string' && error.processingImageNames) {
      processingImageNamesArray = JSON.parse(error.processingImageNames);
    } else if (Array.isArray(error.processingImageNames)) {
      processingImageNamesArray = error.processingImageNames;
    }
  } catch (e) {
    processingImagesArray = [];
    processingImageNamesArray = [];
  }
  
  const hasProcessingImages = processingImagesArray && processingImagesArray.length > 0;
  const isCompleted = error.status === '완료';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={handleBack} data-testid="button-back">
                <ChevronLeft className="w-5 h-5 mr-2" />
                목록으로 돌아가기
              </Button>
              <div className="h-6 border-l border-gray-300"></div>
              <h1 className="text-lg font-semibold text-gray-900">오류 편집 - #{error.id}</h1>
            </div>
            <div className="flex items-center space-x-3">
              {/* <Badge className={getPriorityColor(error.priority)}>
                {error.priority}
              </Badge> */}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Panel - Form & Details */}
          <div className="space-y-6">
            {/* Error Information Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Monitor className="w-5 h-5 mr-2" />
                  오류 신청 정보
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">제목</label>
                  <p className="text-sm text-gray-900 font-medium mt-1">{error.title}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700">시스템</label>
                    <p className="text-sm text-gray-900 mt-1">{formatSystemName(error.system)}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700">상태</label>
                    <p className="text-sm text-gray-900 mt-1 p-2 bg-yellow-50 border border-yellow-200 rounded">
                      {status}
                    </p>
                  </div>
                  {error.defectType && (
                    <div>
                      <label className="text-sm font-medium text-gray-700">결함유형</label>
                      <p className="text-sm text-gray-900 mt-1">
                        {defectTypes.find(type => type.id === error.defectType)?.name || error.defectType}
                      </p>
                    </div>
                  )}
                  {error.defectGrade && (
                    <div>
                      <label className="text-sm font-medium text-gray-700">결함등급</label>
                      <p className="text-sm text-gray-900 mt-1">
                        {defectGrades.find(grade => grade.id === error.defectGrade)?.name || error.defectGrade}
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 flex items-center">
                      <Calendar className="w-4 h-4 mr-1" />
                      신고일
                    </label>
                    <p className="text-sm text-gray-900 mt-1">
                      {error.createdAt ? new Date(error.createdAt * 1000).toLocaleString('ko-KR', {
                        year: 'numeric',
                        month: '2-digit', 
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Seoul'
                      }) : '-'}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 flex items-center">
                      <User className="w-4 h-4 mr-1" />
                      접수자
                    </label>
                    <p className="text-sm text-gray-900 mt-1">
                      {error.reporterName || error.reporterId}
                      {error.employeeId && ` (${error.employeeId})`}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* System Environment */}
            <Card>
              <CardHeader className="cursor-pointer" onClick={() => setIsSystemDetailsVisible(!isSystemDetailsVisible)}>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Monitor className="w-5 h-5 mr-2" />
                    시스템 상세
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    data-testid="button-toggle-system-details"
                  >
                    {isSystemDetailsVisible ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </Button>
                </CardTitle>
              </CardHeader>
              {isSystemDetailsVisible && (
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700">브라우저:</label>
                      <p className="text-sm text-gray-900 mt-1">{error?.browser || "정보 없음"}</p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700">운영체제:</label>
                      <p className="text-sm text-gray-900 mt-1">{error?.os || "정보 없음"}</p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700">시스템(OS):</label>
                      <p className="text-sm text-gray-900 mt-1">{error?.platform || "정보 없음"}</p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700">화면 해상도:</label>
                      <p className="text-sm text-gray-900 mt-1">{error?.screenResolution || "정보 없음"}</p>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>

            {/* Error Content */}
            <Card>
              <CardHeader>
                <CardTitle>오류 내용</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-gray-50 rounded-lg border">
                  <p className="text-sm text-gray-900 whitespace-pre-wrap">{error.content}</p>
                </div>
              </CardContent>
            </Card>

            {/* 처리 내용 입력 카드 */}
            <Card>
              <CardHeader>
                <CardTitle>처리 내용</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <User className="w-4 h-4 inline mr-1" />
                      처리 담당자
                    </label>
                    <Input
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      placeholder="담당자 이름 입력"
                      data-testid="input-assigned-to"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <Calendar className="w-4 h-4 inline mr-1" />
                      예상 완료일
                    </label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-start text-left font-normal"
                          data-testid="button-select-completion-date"
                        >
                          <Calendar className="mr-2 h-4 w-4" />
                          {expectedCompletionDate ? (
                            format(expectedCompletionDate, "PPP", { locale: ko })
                          ) : (
                            <span className="text-gray-500">날짜 선택</span>
                          )}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <CalendarComponent
                          mode="single"
                          selected={expectedCompletionDate}
                          onSelect={setExpectedCompletionDate}
                          initialFocus
                          locale={ko}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    처리 내용 작성
                  </label>
                  <Textarea
                    value={processingNote}
                    onChange={(e) => setProcessingNote(e.target.value)}
                    placeholder="오류 처리 내용을 입력하세요..."
                    className="min-h-[150px]"
                    data-testid="textarea-processing-note"
                  />
                </div>
                
                {/* 파일 업로드 영역 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    처리 결과 첨부 파일 (선택사항)
                  </label>
                  <div 
                    className={`border-2 border-dashed rounded-lg p-5 text-center transition-colors ${
                      isDragOverProcessing 
                        ? 'border-blue-500 bg-blue-50' 
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                    onDragOver={handleDragOverProcessing}
                    onDragLeave={handleDragLeaveProcessing}
                    onDrop={handleDropProcessing}
                  >
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleProcessingImageUpload}
                      className="hidden"
                      id="processing-file-upload"
                      data-testid="input-processing-file-upload"
                    />
                    <label
                      htmlFor="processing-file-upload"
                      className="cursor-pointer flex flex-col items-center space-y-2"
                    >
                      <Upload className={`w-8 h-8 ${isDragOverProcessing ? 'text-blue-500' : 'text-gray-400'}`} />
                      <div className="text-sm text-gray-600">
                        <span className="font-semibold text-blue-600">클릭하여 파일 선택</span>
                        <span> 또는 드래그 앤 드롭</span>
                      </div>
                      <p className="text-xs text-gray-500">
                        이미지 파일만 가능 (최대 10MB)
                      </p>
                    </label>
                  </div>
                  
                  {/* 선택된 파일 목록 */}
                  {processingImages.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm font-medium text-gray-700">
                        선택된 파일 ({processingImages.length}개)
                      </p>
                      <div className="space-y-2">
                        {processingImages.map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
                          >
                            <div className="flex items-center space-x-3 flex-1 min-w-0">
                              <FileImage className="w-5 h-5 text-gray-400 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {file.name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {(file.size / 1024).toFixed(1)} KB
                                </p>
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeProcessingImage(index)}
                              className="ml-2 text-red-600 hover:text-red-700 hover:bg-red-50"
                              data-testid={`button-remove-processing-image-${index}`}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                
                {/* 저장 버튼 */}
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={() => handleSave("임시저장")}
                    disabled={updateErrorMutation.isPending}
                    variant="outline"
                    className="flex-1 border-blue-600 text-blue-600 hover:bg-blue-50 py-3"
                    data-testid="button-temp-save"
                  >
                    {updateErrorMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        저장 중...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        임시 저장
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={() => handleSave("완료")}
                    disabled={updateErrorMutation.isPending || !processingNote.trim()}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3"
                    data-testid="button-complete-processing"
                  >
                    {updateErrorMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        처리 중...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 mr-2" />
                        오류 처리 완료
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Panel - Image Viewer & AI Analysis */}
          <div className="space-y-6">
            {/* 첨부파일 뷰어 섹션 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Paperclip className="w-5 h-5 mr-2" />
                    📎 첨부파일 뷰어
                  </div>
                  {hasAttachments && (
                    <div className="text-sm text-gray-500">
                      {currentImageIndex + 1} / {attachments.length}
                    </div>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {hasAttachments ? (
                  <div className="space-y-4">
                    {/* Image Viewer */}
                    <div className="relative bg-gray-100 rounded-lg overflow-hidden min-h-[400px] flex items-center justify-center group">
                      {imageLoadErrors.has(currentImageIndex) ? (
                        <div className="text-center text-gray-500 p-8">
                          <div className="mb-4">
                            <svg className="w-16 h-16 mx-auto text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                          <p className="text-sm font-medium">이미지를 로드할 수 없습니다</p>
                          <p className="text-xs text-gray-400 mt-1">파일이 존재하지 않거나 손상되었습니다</p>
                          <p className="text-xs text-gray-400 mt-2 font-mono bg-gray-50 p-2 rounded">
                            {attachments[currentImageIndex]}
                          </p>
                        </div>
                      ) : (
                        <img
                          src={getImageSrc(attachments[currentImageIndex])}
                          alt={`첨부파일 ${currentImageIndex + 1}`}
                          className="max-w-full max-h-[400px] object-contain cursor-pointer transition-transform hover:scale-105"
                          data-testid={`image-viewer-${currentImageIndex}`}
                          onClick={() => setIsImageModalOpen(true)}
                          onError={() => handleImageError(currentImageIndex)}
                        />
                      )}
                      
                      {/* Zoom Overlay Icon */}
                      <div className="absolute top-4 right-4 bg-black/50 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                           onClick={() => setIsImageModalOpen(true)}>
                        <ZoomIn className="w-4 h-4" />
                      </div>
                      
                      {/* Navigation Arrows */}
                      {attachments.length > 1 && (
                        <>
                          <Button
                            variant="outline"
                            size="icon"
                            className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                            onClick={prevImage}
                            disabled={currentImageIndex === 0}
                            data-testid="button-prev-image"
                          >
                            <ArrowLeft className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                            onClick={nextImage}
                            disabled={currentImageIndex === attachments.length - 1}
                            data-testid="button-next-image"
                          >
                            <ArrowRight className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>

                    {/* Image Thumbnails */}
                    {attachments.length > 1 && (
                      <div className="flex space-x-2 overflow-x-auto pb-2">
                        {attachments.map((filename, index) => (
                          <button
                            key={index}
                            onClick={() => {
                              setCurrentImageIndex(index);
                              setImageAnalysis(""); // Clear analysis when switching via thumbnail
                            }}
                            className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 ${
                              index === currentImageIndex ? 'border-blue-500' : 'border-gray-200'
                            }`}
                            data-testid={`thumbnail-${index}`}
                          >
                            {imageLoadErrors.has(index) ? (
                              <div className="w-full h-full flex items-center justify-center bg-gray-200">
                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </div>
                            ) : (
                              <img
                                src={getImageSrc(filename)}
                                alt={`썸네일 ${index + 1}`}
                                className="w-full h-full object-cover"
                                onError={() => handleImageError(index)}
                              />
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* File Information */}
                    <div className="text-sm text-gray-600 space-y-1">
                      <p>
                        <span className="font-medium">파일명:</span>{' '}
                        {attachments[currentImageIndex].split('/').pop()}
                      </p>
                      <div className="flex items-center justify-between">
                        {imageLoadErrors.has(currentImageIndex) ? (
                          <span className="text-gray-400">파일을 사용할 수 없음</span>
                        ) : (
                          <a
                            href={getImageSrc(attachments[currentImageIndex])}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800 hover:underline"
                            data-testid={`link-download-${currentImageIndex}`}
                          >
                            원본 파일 다운로드
                          </a>
                        )}
                      </div>
                    </div>

                    {/* AI Analysis Results */}

                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <Paperclip className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    <p>첨부된 파일이 없습니다.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 오류 수정 파일 뷰어 (처리 이미지가 있을 때 표시) */}
            {hasProcessingImages && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center">
                      <FileImage className="w-5 h-5 mr-2 text-green-600" />
                      📁 오류 수정 파일 뷰어
                    </div>
                    <div className="text-sm text-gray-500">
                      {processingImagesArray.length}개의 처리 이미지
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="text-sm text-gray-600 mb-3">
                      오류 처리 시 첨부한 이미지 파일입니다.
                    </div>
                    {/* 처리 이미지 그리드 */}
                    <div className="grid grid-cols-2 gap-4">
                      {processingImagesArray.map((filename, index) => (
                        <div key={index} className="space-y-2">
                          <div className="relative bg-gray-100 rounded-lg overflow-hidden h-40 flex items-center justify-center group">
                            <img
                              src={filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`}
                              alt={`처리 이미지 ${index + 1}`}
                              className="max-w-full max-h-full object-contain"
                              data-testid={`processing-image-${index}`}
                            />
                            <div className={`absolute top-2 right-2 text-white px-2 py-1 rounded text-xs font-medium ${
                              isCompleted ? 'bg-green-600' : 'bg-blue-600'
                            }`}>
                              {isCompleted ? '처리 완료' : '임시 저장'}
                            </div>
                          </div>
                          <div className="text-xs text-gray-600">
                            <p className="font-medium truncate">
                              {processingImageNamesArray[index] || filename.split('/').pop()}
                            </p>
                            <a
                              href={filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 hover:underline"
                              data-testid={`link-download-processing-${index}`}
                            >
                              다운로드
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Image Modal Overlay */}
      {isImageModalOpen && hasAttachments && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setIsImageModalOpen(false)}
          data-testid="image-modal-overlay"
        >
          <div className="relative max-w-screen-lg max-h-screen-90 bg-white rounded-lg overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="absolute top-0 left-0 right-0 bg-white/90 backdrop-blur-sm p-4 z-10 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <h3 className="text-lg font-semibold text-gray-800">
                  첨부파일 {currentImageIndex + 1} / {attachments.length}
                </h3>
                <span className="text-sm text-gray-600">
                  {attachments[currentImageIndex].split('/').pop()}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsImageModalOpen(false)}
                className="text-gray-600 hover:text-gray-800"
                data-testid="button-close-modal"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* Modal Image */}
            <div className="flex items-center justify-center min-h-[400px] pt-16 pb-4">
              {imageLoadErrors.has(currentImageIndex) ? (
                <div className="flex flex-col items-center justify-center p-8 bg-gray-50 rounded-lg">
                  <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-700 mb-2">이미지를 불러올 수 없습니다</h3>
                  <p className="text-sm text-gray-500 text-center mb-2">
                    파일이 존재하지 않거나 손상되었을 수 있습니다.
                  </p>
                  <p className="text-xs text-gray-400">
                    파일 경로: {attachments[currentImageIndex]}
                  </p>
                </div>
              ) : (
                <img
                  src={attachments[currentImageIndex].startsWith('/uploads/') 
                    ? attachments[currentImageIndex] 
                    : `/uploads/${attachments[currentImageIndex]}`}
                  alt={`첨부파일 ${currentImageIndex + 1}`}
                  className="max-w-full max-h-full object-contain"
                  data-testid="modal-image"
                  onClick={(e) => e.stopPropagation()}
                  onError={() => handleImageError(currentImageIndex)}
                />
              )}
            </div>

            {/* Navigation Arrows for Modal */}
            {attachments.length > 1 && (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-white/90 hover:bg-white shadow-lg"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex(prev => prev > 0 ? prev - 1 : attachments.length - 1);
                  }}
                  data-testid="button-modal-prev"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-white/90 hover:bg-white shadow-lg"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex(prev => prev < attachments.length - 1 ? prev + 1 : 0);
                  }}
                  data-testid="button-modal-next"
                >
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </>
            )}

            {/* Image Thumbnails in Modal */}
            {attachments.length > 1 && (
              <div className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur-sm p-4">
                <div className="flex space-x-2 overflow-x-auto justify-center">
                  {attachments.map((filename, index) => (
                    <button
                      key={index}
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentImageIndex(index);
                      }}
                      className={`flex-shrink-0 w-12 h-12 rounded overflow-hidden border-2 ${
                        index === currentImageIndex ? 'border-blue-500' : 'border-gray-200'
                      } hover:border-blue-300 transition-colors`}
                      data-testid={`modal-thumbnail-${index}`}
                    >
                      <img
                        src={filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`}
                        alt={`썸네일 ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Comments Section */}
      {error && user && (
        <div className="container mx-auto px-4 py-6 max-w-7xl">
          <Comments errorId={parseInt(errorId)} currentUser={user} />
        </div>
      )}
      
      <Footer />
    </div>
  );
}