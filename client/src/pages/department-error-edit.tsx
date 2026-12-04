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
import { ArrowLeft, Save, Calendar, User, Upload, X, FileImage } from "lucide-react";
import { isUnauthorizedError } from "@/lib/authUtils";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import type { Error as ErrorType } from "@shared/schema";
import { defectTypes, defectGrades } from "@shared/defect-data";
import Footer from "@/components/Footer";

interface DepartmentErrorEditProps {
  errorId: string;
}

export default function DepartmentErrorEdit({ errorId }: DepartmentErrorEditProps) {
  const [, setLocation] = useLocation();
  const [processingNote, setProcessingNote] = useState("");
  const [status, setStatus] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [expectedCompletionDate, setExpectedCompletionDate] = useState<Date | undefined>(undefined);
  
  // 처리 이미지 관련 상태
  const [processingImages, setProcessingImages] = useState<File[]>([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isDragOverProcessing, setIsDragOverProcessing] = useState(false);
  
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
      setStatus(error.status);
      setProcessingNote(error.processingNote || "");
      setAssignedTo(error.assignedTo || "");
      if (error.expectedCompletionDate) {
        setExpectedCompletionDate(new Date(error.expectedCompletionDate * 1000));
      }
    }
  }, [error]);

  const updateErrorMutation = useMutation({
    mutationFn: async ({ status, processingNote, assignedTo, expectedCompletionDate }: { status: string; processingNote?: string; assignedTo?: string; expectedCompletionDate?: number }) => {
      const updateData: any = { status };
      if (processingNote) {
        updateData.processingNote = processingNote;
      }
      if (assignedTo) {
        updateData.assignedTo = assignedTo;
      }
      if (expectedCompletionDate) {
        updateData.expectedCompletionDate = expectedCompletionDate;
      }
      await apiRequest(`/api/errors/${errorId}`, 'PATCH', updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/errors'] });
      toast({
        title: "저장 완료",
        description: "오류 처리 내용이 성공적으로 저장되었습니다.",
      });
      setLocation('/my-errors');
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

  const uploadProcessingImages = async () => {
    if (processingImages.length === 0) return;

    const formData = new FormData();
    processingImages.forEach((file) => {
      formData.append('processingImages', file);
    });

    try {
      // FormData는 Content-Type을 자동으로 설정하므로 fetch를 직접 사용
      const res = await fetch(`/api/errors/${errorId}/processing-images`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!res.ok) {
        throw new Error('Failed to upload images');
      }
      
      setProcessingImages([]);
      queryClient.invalidateQueries({ queryKey: ['/api/errors', errorId] });
    } catch (error) {
      throw error;
    }
  };

  const handleSave = async (action: "임시저장" | "저장") => {
    if (!processingNote.trim() && action === "저장") {
      toast({
        title: "입력 필요",
        description: "처리 내용을 입력해주세요.",
        variant: "destructive",
      });
      return;
    }
    
    // 처리 이미지가 있는 경우 먼저 업로드
    if (processingImages.length > 0) {
      try {
        setIsUploadingImages(true);
        await uploadProcessingImages();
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
        return;
      }
      setIsUploadingImages(false);
    }
    
    const finalNote = processingNote.trim();
    
    let finalStatus = status;
    if (action === "임시저장") {
      finalStatus = "처리중";
    } else if (action === "저장") {
      finalStatus = "완료";
    }
    
    const expectedCompletionTimestamp = expectedCompletionDate 
      ? Math.floor(expectedCompletionDate.getTime() / 1000) 
      : undefined;
    
    updateErrorMutation.mutate({ 
      status: finalStatus, 
      processingNote: finalNote,
      assignedTo: assignedTo.trim() || undefined,
      expectedCompletionDate: expectedCompletionTimestamp
    });
  };

  const handleProcessingImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (processingImages.length + files.length > 5) {
      toast({
        title: "이미지 개수 초과",
        description: "최대 5개의 이미지만 업로드할 수 있습니다.",
        variant: "destructive",
      });
      return;
    }
    
    setProcessingImages(prev => [...prev, ...files]);
  };

  const removeProcessingImage = (index: number) => {
    setProcessingImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleProcessingDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverProcessing(true);
  };

  const handleProcessingDragLeave = () => {
    setIsDragOverProcessing(false);
  };

  const handleProcessingDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverProcessing(false);
    
    const files = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('image/'));
    
    if (processingImages.length + files.length > 5) {
      toast({
        title: "이미지 개수 초과",
        description: "최대 5개의 이미지만 업로드할 수 있습니다.",
        variant: "destructive",
      });
      return;
    }
    
    setProcessingImages(prev => [...prev, ...files]);
  };

  const getDefectTypeName = (id: string) => {
    const defectType = defectTypes.find(type => type.id === id);
    return defectType?.name || id;
  };

  const getDefectGradeName = (id: string) => {
    const defectGrade = defectGrades.find(grade => grade.id === id);
    return defectGrade?.name || id;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "신청":
        return "bg-yellow-100 text-yellow-800";
      case "접수":
        return "bg-blue-100 text-blue-800";
      case "처리중":
        return "bg-purple-100 text-purple-800";
      case "완료":
        return "bg-green-100 text-green-800";
      case "보류":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-gray-600">로딩 중...</div>
        </div>
      </div>
    );
  }

  if (!error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-gray-600">오류를 찾을 수 없습니다.</div>
        </div>
      </div>
    );
  }

  const attachments = error.attachments ? JSON.parse(error.attachments) : [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <Button 
              variant="ghost" 
              onClick={() => setLocation('/my-errors')}
              data-testid="button-back"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              목록으로 돌아가기
            </Button>
            <Badge className={getStatusColor(status)}>
              {status}
            </Badge>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
        {/* 오류 정보 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>오류 정보</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700">제목</label>
              <p className="mt-1 text-gray-900">{error.title}</p>
            </div>
            
            <div>
              <label className="text-sm font-medium text-gray-700">내용</label>
              <p className="mt-1 text-gray-900 whitespace-pre-wrap">{error.content}</p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">시스템</label>
                <p className="mt-1 text-gray-900">{error.system}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">우선순위</label>
                <p className="mt-1 text-gray-900">{error.priority}</p>
              </div>
              {error.defectType && (
                <div>
                  <label className="text-sm font-medium text-gray-700">결함유형</label>
                  <p className="mt-1 text-gray-900">{getDefectTypeName(error.defectType)}</p>
                </div>
              )}
              {error.defectGrade && (
                <div>
                  <label className="text-sm font-medium text-gray-700">결함등급</label>
                  <p className="mt-1 text-gray-900">{getDefectGradeName(error.defectGrade)}</p>
                </div>
              )}
            </div>

            {attachments.length > 0 && (
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-2">첨부 이미지</label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {attachments.map((filename: string, index: number) => (
                    <img
                      key={index}
                      src={filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`}
                      alt={`첨부 이미지 ${index + 1}`}
                      className="w-full h-32 object-cover rounded border"
                    />
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 처리 정보 입력 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>처리 정보</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2 mb-2">
                <User className="w-4 h-4" />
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
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4" />
                완료 예정일
              </label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal"
                    data-testid="button-expected-date"
                  >
                    <Calendar className="mr-2 h-4 w-4" />
                    {expectedCompletionDate ? format(expectedCompletionDate, "PPP", { locale: ko }) : "날짜 선택"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <CalendarComponent
                    mode="single"
                    selected={expectedCompletionDate}
                    onSelect={setExpectedCompletionDate}
                    locale={ko}
                    disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">
                처리 내용
              </label>
              <Textarea
                value={processingNote}
                onChange={(e) => setProcessingNote(e.target.value)}
                placeholder="오류 처리 내용을 입력하세요..."
                className="min-h-[150px]"
                data-testid="textarea-processing-note"
              />
            </div>

            {/* 처리 이미지 업로드 */}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-2">
                처리 이미지 (최대 5개)
              </label>
              
              <div
                className={`border-2 border-dashed rounded-lg p-6 text-center ${
                  isDragOverProcessing ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                }`}
                onDragOver={handleProcessingDragOver}
                onDragLeave={handleProcessingDragLeave}
                onDrop={handleProcessingDrop}
              >
                <input
                  type="file"
                  id="processing-image-upload"
                  accept="image/*"
                  multiple
                  onChange={handleProcessingImageChange}
                  className="hidden"
                  data-testid="input-processing-images"
                />
                <label
                  htmlFor="processing-image-upload"
                  className="cursor-pointer flex flex-col items-center"
                >
                  <Upload className="w-12 h-12 text-gray-400 mb-2" />
                  <span className="text-sm text-gray-600">
                    클릭하거나 드래그하여 이미지 업로드
                  </span>
                  <span className="text-xs text-gray-500 mt-1">
                    PNG, JPG, GIF (최대 5개)
                  </span>
                </label>
              </div>

              {processingImages.length > 0 && (
                <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-4">
                  {processingImages.map((file, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={`처리 이미지 ${index + 1}`}
                        className="w-full h-32 object-cover rounded border"
                      />
                      <button
                        onClick={() => removeProcessingImage(index)}
                        className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        data-testid={`button-remove-image-${index}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <div className="mt-1 text-xs text-gray-600 truncate">
                        {file.name}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {error.processingImages && JSON.parse(error.processingImages).length > 0 && (
                <div className="mt-4">
                  <label className="text-sm font-medium text-gray-700 block mb-2">
                    기존 처리 이미지
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {JSON.parse(error.processingImages).map((filename: string, index: number) => (
                      <div key={index} className="relative">
                        <img
                          src={filename.startsWith('/uploads/') ? filename : `/uploads/${filename}`}
                          alt={`기존 처리 이미지 ${index + 1}`}
                          className="w-full h-32 object-cover rounded border"
                        />
                        <div className="absolute top-1 left-1 bg-blue-500 text-white text-xs px-2 py-1 rounded">
                          <FileImage className="w-3 h-3 inline mr-1" />
                          기존
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 저장 버튼 */}
        <div className="flex gap-4 justify-end">
          <Button
            onClick={() => handleSave("임시저장")}
            variant="outline"
            disabled={updateErrorMutation.isPending || isUploadingImages}
            data-testid="button-temp-save"
          >
            <Save className="w-4 h-4 mr-2" />
            임시저장 (처리중)
          </Button>
          <Button
            onClick={() => handleSave("저장")}
            disabled={updateErrorMutation.isPending || isUploadingImages}
            data-testid="button-save"
          >
            <Save className="w-4 h-4 mr-2" />
            {updateErrorMutation.isPending || isUploadingImages ? "저장 중..." : "저장 (완료)"}
          </Button>
        </div>
      </div>

      <Footer />
    </div>
  );
}
