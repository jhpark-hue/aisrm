import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { insertErrorSchema } from "@shared/schema";
import { z } from "zod";
import { Loader2, Send, Upload, X, FileImage, Monitor, ArrowLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import { formatBrowserString, getSystemInfo, type SystemInfo } from "@/lib/system-info";
import { getApiUrl } from "@/config/api";
import Footer from "@/components/Footer";
import AnnouncementPopup from "@/components/AnnouncementPopup";
import {
  isImageFile,
  isReadableImage,
  showUnreadableImageAlert,
} from "@/lib/image-file-validation";

const formSchema = insertErrorSchema
  .omit({
    title: true,           // 서버에서 AI가 자동 생성
    reporterId: true,      // 서버에서 자동 설정 (로그인 사용자 또는 "anonymous")
    createdAt: true,
    updatedAt: true,
  })
  .extend({
    content: z.string().min(10, "내용을 최소 10자 이상 입력해주세요").max(300, "내용은 최대 300자까지 입력 가능합니다"),
    reporterName: z.string().optional(),
    employeeId: z.string().optional(),
  });

type FormData = z.infer<typeof formSchema>;

export default function ErrorSubmitPage() {
  const { toast } = useToast();
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [isCapturingScreen, setIsCapturingScreen] = useState(false);
  const [contentLength, setContentLength] = useState(0);

  // 시스템 목록 가져오기 (인증 불필요)
  const { data: systemsData } = useQuery<{ key: string; value: string[] }>({
    queryKey: ['/api/settings/systems'],
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false, // 인증 없이 접근 가능하므로 재시도 불필요
  });

  // 시스템 정보 및 모바일 환경 감지
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const info = getSystemInfo();
        setSystemInfo(info);
        
        const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
                              ('ontouchstart' in window) ||
                              (window.screen.width <= 768);
        setIsMobile(isMobileDevice);
      } catch (error) {
        console.error('Error loading system info:', error);
        setSystemInfo({
          browser: 'Unknown',
          browserVersion: '',
          os: 'Unknown',
          platform: navigator.platform || 'Unknown',
          screenResolution: 'Unknown',
          userAgent: navigator.userAgent || 'Unknown'
        });
        
        const isMobileDevice = window.screen.width <= 768;
        setIsMobile(isMobileDevice);
      }
    }
  }, []);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      content: "",
      system: systemsData?.value[0] || "",
      priority: "보통",
      browser: "",
      os: "",
      screenResolution: "",
      reporterName: "",
      employeeId: "",
    },
  });

  // 시스템 정보가 로드되면 폼에 설정
  useEffect(() => {
    if (systemInfo) {
      form.setValue('browser', formatBrowserString(systemInfo));
      form.setValue('os', systemInfo.os);
      form.setValue('screenResolution', systemInfo.screenResolution);
    }
  }, [systemInfo, form]);

  // 시스템 목록이 로드되면 첫 번째 시스템을 기본값으로 설정
  useEffect(() => {
    if (systemsData?.value && systemsData.value.length > 0 && !form.getValues('system')) {
      form.setValue('system', systemsData.value[0]);
    }
  }, [systemsData, form]);

  // 자동 제목 생성과 시스템 분류는 서버에서 처리됩니다

  const submitMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const formData = new FormData();
      
      Object.entries(data).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          formData.append(key, String(value));
        }
      });
      
      // 오류 접수 시 상태는 항상 "신청"으로 설정
      formData.append('status', '신청');
      
      if (systemInfo) {
        formData.set('browser', formatBrowserString(systemInfo));
        formData.set('os', systemInfo.os);
        formData.set('platform', systemInfo.platform);
        formData.set('screenResolution', systemInfo.screenResolution);
      }
      
      attachments.forEach((file) => {
        formData.append(`attachments`, file);
      });
      
      const response = await fetch(getApiUrl("/api/errors"), {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        throw new Error(errorBody?.message || `${response.status}: ${response.statusText}`);
      }
      
      return response.json();
    },
    onSuccess: () => {
      const successDialog = document.createElement('div');
      successDialog.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
      `;
      
      successDialog.innerHTML = `
        <div style="
          background: white;
          border-radius: 12px;
          padding: 32px;
          max-width: 400px;
          margin: 20px;
          text-align: center;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
        ">
          <div style="
            width: 64px;
            height: 64px;
            background: #10b981;
            border-radius: 50%;
            margin: 0 auto 24px;
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3">
              <polyline points="20,6 9,17 4,12"></polyline>
            </svg>
          </div>
          <h3 style="
            font-size: 20px;
            font-weight: 600;
            color: #111827;
            margin-bottom: 12px;
          ">접수 완료</h3>
          <p style="
            color: #6b7280;
            margin-bottom: 24px;
            line-height: 1.6;
          ">신청하신 내용으로 접수가 되었습니다.<br>빠른 시일안에 처리하여 회신 드리겠습니다.</p>
          <button id="confirm-btn" style="
            background: #3b82f6;
            color: white;
            border: none;
            border-radius: 8px;
            padding: 12px 24px;
            font-size: 16px;
            font-weight: 500;
            cursor: pointer;
            width: 100%;
            transition: background-color 0.2s;
          ">확인</button>
        </div>
      `;
      
      document.body.appendChild(successDialog);
      
      const confirmBtn = successDialog.querySelector('#confirm-btn');
      confirmBtn?.addEventListener('click', () => {
        document.body.removeChild(successDialog);
        
        // 팝업이나 새 창으로 열린 경우 창을 닫음
        // window.opener가 있거나 window.name이 'errorReport'인 경우
        if (window.opener || window.name === 'errorReport') {
          window.close();
        } else {
          // 일반 창인 경우 메인 페이지로 이동
          window.location.href = '/';
        }
      });
      
      form.reset();
      setAttachments([]);
    },
    onError: (error) => {
      toast({
        title: "오류 접수 실패",
        description: "오류 접수 중 문제가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    submitMutation.mutate(data);
  };

  // 화면 캡처 기능
  const handleScreenCapture = async () => {
    if (!('getDisplayMedia' in navigator.mediaDevices)) {
      toast({
        title: "화면 캡처 지원 안됨",
        description: "이 브라우저는 화면 캡처를 지원하지 않습니다.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsCapturingScreen(true);
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true
      });

      const video = document.createElement('video');
      video.srcObject = stream;
      video.play();

      video.addEventListener('loadedmetadata', () => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(video, 0, 0);
        
        canvas.toBlob((blob) => {
          if (blob) {
            // 파일 개수 체크
            if (attachments.length >= 5) {
              toast({
                title: "파일 개수 초과",
                description: "최대 5개의 파일까지만 첨부할 수 있습니다.",
                variant: "destructive",
              });
              return;
            }
            
            const file = new File([blob], `screenshot-${Date.now()}.png`, { type: 'image/png' });
            setAttachments(prev => [...prev, file]);
            toast({
              title: "화면 캡처 완료",
              description: "화면이 성공적으로 캡처되어 첨부되었습니다.",
            });
          }
        }, 'image/png');
        
        stream.getTracks().forEach(track => track.stop());
        setIsCapturingScreen(false);
      });
    } catch (error) {
      setIsCapturingScreen(false);
      toast({
        title: "화면 캡처 실패",
        description: "화면 캡처 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 파일 처리 함수
  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(file => {
      const isValidType = isImageFile(file);
      const isValidSize = file.size <= 10 * 1024 * 1024;
      
      if (!isValidType) {
        toast({
          title: "파일 형식 오류",
          description: "이미지 파일만 업로드할 수 있습니다.",
          variant: "destructive",
        });
      }
      
      if (!isValidSize) {
        toast({
          title: "파일 크기 오류",
          description: "파일 크기는 10MB 이하로 제한됩니다.",
          variant: "destructive",
        });
      }
      
      return isValidType && isValidSize;
    });

    if (validFiles.length > 0) {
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

      if (readableFiles.length === 0) return;

      if (attachments.length + readableFiles.length > 5) {
        toast({
          title: "파일 개수 초과",
          description: "최대 5개의 파일까지만 첨부할 수 있습니다.",
          variant: "destructive",
        });
        return;
      }
      
      setAttachments(prev => [...prev, ...readableFiles]);
      toast({
        title: "파일 첨부 완료",
        description: `${readableFiles.length}개의 파일이 첨부되었습니다.`,
      });
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      void processFiles(files);
    }
    event.target.value = "";
  };

  const handleDragOver = (event: React.DragEvent) => {
    if (isMobile) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragEnter = (event: React.DragEvent) => {
    if (isMobile) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: React.DragEvent) => {
    if (isMobile) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (event: React.DragEvent) => {
    if (isMobile) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
    
    const files = event.dataTransfer.files;
    if (files) {
      processFiles(files);
    }
  };

  const triggerFileInput = () => {
    const fileInput = document.getElementById('file-upload') as HTMLInputElement;
    fileInput?.click();
  };

  // 내용 변경 시 글자 수만 카운트
  const handleContentChange = (value: string) => {
    const truncatedValue = value.slice(0, 300);
    setContentLength(truncatedValue.length);
    form.setValue("content", truncatedValue);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-4 sm:py-8">
      <AnnouncementPopup />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16">
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
              <div className="flex items-center space-x-3">
                <img
                  src="/ai-error-system-logo.png"
                  alt="AI 기반 오류 접수 시스템 로고"
                  className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                />
                <div>
                  <CardTitle className="text-xl sm:text-2xl">AI 기반 오류 접수 시스템</CardTitle>
                  <CardDescription className="text-sm sm:text-base">
                    오류에 대한 상세한 정보를 입력해주시면, 담당자가 검토한 후 빠르게 처리하겠습니다.
                  </CardDescription>
                </div>
              </div>
              <Link href="/">
                <Button variant="outline" size="sm" className="w-full sm:w-auto">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  돌아가기
                </Button>
              </Link>
            </div>
          </CardHeader>

          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                
                {/* 시스템 */}
                <FormField
                  control={form.control}
                  name="system"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-bold">시스템</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} data-testid="select-system">
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="시스템을 선택하세요" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {systemsData?.value.map((system) => (
                            <SelectItem key={system} value={system}>
                              {system}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 신고자 및 사번 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                  <FormField
                    control={form.control}
                    name="reporterName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-bold">신고자</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="성명을 입력하세요 (예: 홍길동)"
                            {...field}
                            data-testid="input-reporter-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="employeeId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-bold">사번</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="사번을 입력하세요"
                            {...field}
                            data-testid="input-employee-id"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* 오류 내용 */}
                <FormField
                  control={form.control}
                  name="content"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-bold">오류 내용</FormLabel>
                      <FormControl>
                        <div className="space-y-2">
                          <Textarea
                            placeholder="오류 상황을 자세히 설명해주세요. (최소 10자, 최대 300자)"
                            className="min-h-[120px]"
                            {...field}
                            onChange={(e) => handleContentChange(e.target.value)}
                            maxLength={300}
                            data-testid="textarea-content"
                          />
                          <div className="flex justify-between items-center text-sm text-gray-500">
                            <span>{contentLength}/300</span>
                          </div>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 이미지 첨부 */}
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700">
                        이미지 첨부 (선택사항)
                      </label>
                      {!isMobile && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleScreenCapture}
                          disabled={isCapturingScreen}
                          className="flex items-center space-x-2 text-sm"
                          data-testid="button-screen-capture"
                        >
                          {isCapturingScreen ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Monitor className="w-4 h-4" />
                          )}
                          <span>{isCapturingScreen ? "캡처 중..." : "화면 캡처"}</span>
                        </Button>
                      )}
                    </div>
                    <div 
                      className={`border-2 border-dashed rounded-lg p-5 text-center transition-colors ${
                        isDragOver 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-gray-300 hover:border-gray-400'
                      } ${isMobile ? 'active:bg-gray-50' : ''}`}
                      onDragOver={!isMobile ? handleDragOver : undefined}
                      onDragEnter={!isMobile ? handleDragEnter : undefined}
                      onDragLeave={!isMobile ? handleDragLeave : undefined}
                      onDrop={!isMobile ? handleDrop : undefined}
                      onClick={isMobile ? triggerFileInput : undefined}
                    >
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                        id="file-upload"
                        data-testid="input-file-upload"
                      />
                      <label
                        htmlFor="file-upload"
                        className={`cursor-pointer flex flex-col items-center space-y-2 ${isMobile ? 'w-full h-full' : ''}`}
                      >
                        <Upload className={`w-8 h-8 ${isDragOver ? 'text-blue-500' : 'text-gray-400'}`} />
                        <span className={`text-sm ${isDragOver ? 'text-blue-600 font-medium' : 'text-gray-600'} ${isMobile ? 'font-medium' : ''}`}>
                          {isMobile 
                            ? '이미지 파일 선택하기' 
                            : isDragOver 
                              ? '여기에 파일을 놓으세요' 
                              : '클릭하거나 파일을 드래그해서 이미지를 업로드하세요'
                          }
                        </span>
                        <span className="text-xs text-gray-500">
                          PNG, JPG, GIF, WebP 파일만 가능 (최대 10MB, 5개 파일)
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* 첨부된 파일 목록 */}
                  {attachments.length > 0 && (
                    <div className="space-y-4">
                      <h4 className="text-sm font-medium text-gray-700">첨부된 파일 ({attachments.length}개):</h4>
                      
                      <div className="border rounded-lg overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[500px]">
                            <thead className="bg-gray-50">
                              <tr>
                                <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">순번</th>
                                <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">파일명</th>
                                <th className="hidden sm:table-cell px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">확장자</th>
                                <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">용량</th>
                                <th className="px-2 sm:px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">작업</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {attachments.map((file, index) => {
                                const fileName = file.name;
                                const fileExtension = fileName.split('.').pop()?.toUpperCase() || '';
                                const fileSize = (file.size / 1024 / 1024).toFixed(2);
                                
                                return (
                                  <tr key={index} className="hover:bg-gray-50" data-testid={`file-row-${index}`}>
                                    <td className="px-2 sm:px-4 py-3 text-sm text-gray-900">{index + 1}</td>
                                    <td className="px-2 sm:px-4 py-3 text-sm text-gray-900 max-w-[120px] sm:max-w-[200px] truncate" title={fileName}>
                                      <div className="flex items-center space-x-1 sm:space-x-2">
                                        <FileImage className="w-4 h-4 text-blue-500 flex-shrink-0" />
                                        <span className="truncate text-xs sm:text-sm">{fileName}</span>
                                        <span className="sm:hidden inline-flex items-center px-1 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 ml-1">
                                          {fileExtension}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="hidden sm:table-cell px-2 sm:px-4 py-3 text-sm text-gray-500">
                                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                        {fileExtension}
                                      </span>
                                    </td>
                                    <td className="px-2 sm:px-4 py-3 text-sm text-gray-500">{fileSize} MB</td>
                                    <td className="px-2 sm:px-4 py-3 text-sm">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          setAttachments(prev => prev.filter((_, i) => i !== index));
                                        }}
                                        className="text-red-600 hover:text-red-800 text-xs sm:text-sm px-2 sm:px-3"
                                        data-testid={`button-remove-${index}`}
                                      >
                                        <X className="w-3 h-3 sm:mr-1" />
                                        <span className="hidden sm:inline">삭제</span>
                                      </Button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 제출 버튼 */}
                <div className="flex flex-col sm:flex-row justify-end space-y-3 sm:space-y-0 sm:space-x-4">
                  <Link href="/" className="w-full sm:w-auto">
                    <Button type="button" variant="outline" data-testid="button-cancel" className="w-full sm:w-auto">
                      취소
                    </Button>
                  </Link>
                  <Button
                    type="submit"
                    disabled={submitMutation.isPending}
                    data-testid="button-submit"
                    className="w-full sm:w-auto"
                  >
                    {submitMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Send className="w-4 h-4 mr-2" />
                    )}
                    오류 접수
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
      
      <Footer />
    </div>
  );
}
