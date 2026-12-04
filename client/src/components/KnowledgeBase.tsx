import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, Plus, Search, Eye, Edit, Trash2, Tag, Upload, FileText, MessageCircle, Sparkles, Loader2, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface KnowledgeBase {
  id: number;
  title: string;
  content: string;
  category: string;
  department: string | null;
  tags: string | null;
  relatedErrorIds: string | null;
  attachments: string | null;
  originalNames: string | null;
  parsedContent: string | null;
  chunkCount: number;
  isVectorized: number;
  createdBy: string;
  createdByUsername: string;
  views: number;
  createdAt: number;
  updatedAt: number;
}

const categories = ["FAQ", "해결방법", "가이드", "정책", "기타"];

// 파일명 단축 함수 (긴 파일명을 줄여서 표시)
function truncateFilename(filename: string, maxLength: number = 40): string {
  if (filename.length <= maxLength) return filename;
  
  const extensionIndex = filename.lastIndexOf('.');
  const extension = extensionIndex !== -1 ? filename.substring(extensionIndex) : '';
  const nameWithoutExt = extensionIndex !== -1 ? filename.substring(0, extensionIndex) : filename;
  
  const availableLength = maxLength - extension.length - 3; // 3 for "..."
  if (availableLength < 10) return filename; // 너무 짧으면 그냥 반환
  
  return nameWithoutExt.substring(0, availableLength) + '...' + extension;
}

interface RAGResponse {
  answer: string;
  sources: Array<{
    id: number;
    title: string;
    content: string;
    similarity: number;
  }>;
  usedRAG: boolean;
}

export default function KnowledgeBase() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedKB, setSelectedKB] = useState<KnowledgeBase | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // RAG 질의응답 states
  const [ragQuery, setRagQuery] = useState("");
  const [ragResponse, setRagResponse] = useState<RAGResponse | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [ragProgress, setRagProgress] = useState<{
    stage: 'searching' | 'analyzing' | 'generating' | 'complete';
    message: string;
  } | null>(null);

  // Form states
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);

  const { toast } = useToast();

  // 지식베이스 목록 조회
  const { data, isLoading } = useQuery<{ items: KnowledgeBase[]; total: number }>({
    queryKey: ['/api/knowledge-base', search, selectedCategory],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (selectedCategory) params.append('category', selectedCategory);
      
      const response = await apiRequest(`/api/knowledge-base?${params.toString()}`);
      return response;
    },
  });

  // 지식베이스 생성
  const createKBMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/knowledge-base", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error("Failed to create knowledge base");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base'] });
      setIsCreateDialogOpen(false);
      resetForm();
      toast({
        title: "지식베이스가 생성되었습니다.",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "생성 실패",
        description: "지식베이스 생성 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 지식베이스 수정
  const updateKBMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return await apiRequest(`/api/knowledge-base/${id}`, "PATCH", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base'] });
      setIsEditDialogOpen(false);
      resetForm();
      toast({
        title: "지식베이스가 수정되었습니다.",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "수정 실패",
        description: "지식베이스 수정 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 지식베이스 삭제
  const deleteKBMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/knowledge-base/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base'] });
      toast({
        title: "지식베이스가 삭제되었습니다.",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "삭제 실패",
        description: "지식베이스 삭제 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setTitle("");
    setContent("");
    setCategory("");
    setTagsInput("");
    setSelectedFiles(null);
    setSelectedKB(null);
  };

  const handleCreate = () => {
    if (!title || !content || !category) {
      toast({
        title: "필수 항목을 입력해주세요",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("title", title);
    formData.append("content", content);
    formData.append("category", category);
    
    const tags = tagsInput.split(",").map((t) => t.trim()).filter((t) => t);
    formData.append("tags", JSON.stringify(tags));
    
    // 파일 추가
    if (selectedFiles) {
      Array.from(selectedFiles).forEach((file) => {
        formData.append("files", file);
      });
    }
    
    createKBMutation.mutate(formData);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      // 파일 확장자 기반 검증 (MIME 타입보다 신뢰성 있음)
      const allowedExtensions = ['.pdf', '.docx', '.pptx', '.xlsx', '.odt', '.odp', '.ods'];
      const rejectedExtensions = ['.doc', '.ppt', '.xls'];
      
      const filesArray = Array.from(files);
      
      // 구형 Office 파일 체크
      const oldFormatFiles = filesArray.filter(file => {
        const ext = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] || '';
        return rejectedExtensions.includes(ext);
      });
      
      if (oldFormatFiles.length > 0) {
        toast({
          title: "지원하지 않는 파일 형식",
          description: `구형 Office 파일(.doc, .ppt, .xls)은 지원되지 않습니다. 최신 형식(.docx, .pptx, .xlsx)으로 변환하여 업로드해주세요.`,
          variant: "destructive",
        });
        e.target.value = "";
        return;
      }
      
      // 지원하지 않는 파일 체크
      const invalidFiles = filesArray.filter(file => {
        const ext = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] || '';
        return !allowedExtensions.includes(ext);
      });
      
      if (invalidFiles.length > 0) {
        const invalidNames = invalidFiles.map(f => f.name).join(', ');
        toast({
          title: "지원하지 않는 파일 형식",
          description: `다음 파일은 업로드할 수 없습니다: ${invalidNames}. PDF, DOCX, PPTX, XLSX, ODT, ODP, ODS 파일만 업로드 가능합니다.`,
          variant: "destructive",
        });
        e.target.value = "";
        return;
      }
      
      setSelectedFiles(files);
    }
  };

  const handleEdit = () => {
    if (!selectedKB || !title || !content || !category) {
      toast({
        title: "필수 항목을 입력해주세요",
        variant: "destructive",
      });
      return;
    }

    const tags = tagsInput.split(",").map((t) => t.trim()).filter((t) => t);
    updateKBMutation.mutate({
      id: selectedKB.id,
      data: { title, content, category, tags },
    });
  };

  const handleView = async (kb: KnowledgeBase) => {
    setSelectedKB(kb);
    setIsViewDialogOpen(true);
  };

  const handleEditOpen = (kb: KnowledgeBase) => {
    setSelectedKB(kb);
    setTitle(kb.title);
    setContent(kb.content);
    setCategory(kb.category);
    setTagsInput(parseTags(kb.tags).join(", "));
    setIsEditDialogOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("정말 삭제하시겠습니까?")) {
      deleteKBMutation.mutate(id);
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString("ko-KR");
  };

  const parseTags = (tags: string | null): string[] => {
    if (!tags) return [];
    try {
      const parsed = JSON.parse(tags);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const handleAskQuestion = async () => {
    if (!ragQuery.trim()) {
      toast({
        title: "질문을 입력해주세요",
        variant: "destructive",
      });
      return;
    }

    setIsAsking(true);
    setRagResponse(null);
    setRagProgress({ stage: 'searching', message: '지식베이스 검색 중...' });

    let progressInterval: NodeJS.Timeout | null = null;
    let timeoutId: NodeJS.Timeout | null = null;

    try {
      // 프로그레스 시뮬레이션
      progressInterval = setInterval(() => {
        setRagProgress(prev => {
          if (!prev) return null;
          
          if (prev.stage === 'searching') {
            return { stage: 'analyzing', message: '관련 문서 분석 중...' };
          } else if (prev.stage === 'analyzing') {
            return { stage: 'generating', message: 'AI 답변 생성 중...' };
          }
          return prev;
        });
      }, 3000);

      // 30초 타임아웃 설정 (타이머 정리 포함)
      const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('30초 시간 초과')), 30000);
      });

      const requestPromise = apiRequest("/api/knowledge-base/ask", "POST", {
        query: ragQuery,
        topK: 5,
      }).then(result => {
        if (timeoutId) clearTimeout(timeoutId);
        return result;
      });

      const response = await Promise.race([requestPromise, timeoutPromise]) as any;

      setRagProgress({ stage: 'complete', message: '완료' });

      if (response.success) {
        setRagResponse({
          answer: response.answer,
          sources: response.sources,
          usedRAG: response.usedRAG,
        });
      }
    } catch (error: any) {
      const errorMessage = error?.message || '';
      
      if (errorMessage.includes('30초')) {
        toast({
          title: "시간 초과",
          description: "답변 생성 시간이 30초를 초과했습니다. 질문을 더 간단하게 작성하거나 다시 시도해주세요.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "질의응답 실패",
          description: errorMessage || "질문 처리 중 오류가 발생했습니다.",
          variant: "destructive",
        });
      }
      console.error(error);
    } finally {
      // 타이머와 인터벌 정리
      if (progressInterval) clearInterval(progressInterval);
      if (timeoutId) clearTimeout(timeoutId);
      setIsAsking(false);
      setRagProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center">
          <BookOpen className="w-6 h-6 mr-2" />
          지식베이스
        </h2>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => resetForm()} data-testid="button-create-kb">
              <Plus className="w-4 h-4 mr-2" />
              새 문서 작성
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>새 지식베이스 문서</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">제목</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="문서 제목을 입력하세요"
                  data-testid="input-kb-title"
                />
              </div>
              <div>
                <label className="text-sm font-medium">카테고리</label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger data-testid="select-kb-category">
                    <SelectValue placeholder="카테고리 선택" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">내용</label>
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="문서 내용을 입력하세요"
                  className="min-h-[200px]"
                  data-testid="textarea-kb-content"
                />
              </div>
              <div>
                <label className="text-sm font-medium">태그 (쉼표로 구분)</label>
                <Input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="예: 로그인, 비밀번호, 재설정"
                  data-testid="input-kb-tags"
                />
              </div>
              <div>
                <label className="text-sm font-medium flex items-center">
                  <FileText className="w-4 h-4 mr-1" />
                  파일 첨부 (DOCX, PPTX, XLSX, PDF, ODT, ODP, ODS)
                </label>
                <Input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.pptx,.xlsx,.odt,.odp,.ods"
                  onChange={handleFileChange}
                  className="cursor-pointer"
                  data-testid="input-kb-files"
                />
                {selectedFiles && selectedFiles.length > 0 && (
                  <div className="mt-2 text-sm text-gray-600">
                    <p className="font-medium">선택된 파일 ({selectedFiles.length}개):</p>
                    <ul className="space-y-1">
                      {Array.from(selectedFiles).map((file, index) => (
                        <li 
                          key={index} 
                          className="flex items-center gap-2 p-2 bg-gray-50 rounded border border-gray-200"
                          title={file.name}
                        >
                          <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <span className="truncate flex-1 text-sm">
                            {truncateFilename(file.name)}
                          </span>
                          <span className="text-xs text-gray-500 flex-shrink-0">
                            ({(file.size / 1024).toFixed(1)} KB)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  파일을 업로드하면 자동으로 텍스트를 추출하여 RAG 검색에 활용됩니다.
                </p>
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  취소
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={createKBMutation.isPending}
                  data-testid="button-submit-kb"
                >
                  {createKBMutation.isPending ? "생성 중..." : "생성"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search and Filter */}
      <div className="flex space-x-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="검색..."
            className="pl-10"
            data-testid="input-kb-search"
          />
        </div>
        <Select value={selectedCategory || "all"} onValueChange={(value) => setSelectedCategory(value === "all" ? "" : value)}>
          <SelectTrigger className="w-[200px]" data-testid="select-filter-category">
            <SelectValue placeholder="모든 카테고리" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">모든 카테고리</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* RAG 질의응답 */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center text-lg">
            <Sparkles className="w-5 h-5 mr-2 text-blue-600" />
            AI 기반 질의응답 (RAG)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex space-x-2">
            <div className="relative flex-1">
              <MessageCircle className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAskQuestion()}
                placeholder="지식베이스에 질문하세요... (예: 로그인 오류 해결 방법은?)"
                className="pl-10"
                data-testid="input-rag-query"
              />
            </div>
            <Button
              onClick={handleAskQuestion}
              disabled={isAsking || !ragQuery.trim()}
              data-testid="button-ask-rag"
            >
              {isAsking ? "생각 중..." : "질문하기"}
            </Button>
          </div>

          {/* 프로그레스 표시 */}
          {isAsking && ragProgress && (
            <div className="bg-white p-4 rounded-lg border border-blue-300 shadow-sm animate-in fade-in duration-300">
              <div className="flex items-center space-x-3">
                <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">{ragProgress.message}</p>
                  <div className="mt-2 flex items-center space-x-2">
                    <div className="flex items-center space-x-1">
                      {ragProgress.stage === 'searching' ? (
                        <Loader2 className="w-3 h-3 text-blue-600 animate-spin" />
                      ) : (
                        <CheckCircle className="w-3 h-3 text-green-600" />
                      )}
                      <span className="text-xs text-gray-600">검색</span>
                    </div>
                    <span className="text-gray-300">→</span>
                    <div className="flex items-center space-x-1">
                      {ragProgress.stage === 'analyzing' ? (
                        <Loader2 className="w-3 h-3 text-blue-600 animate-spin" />
                      ) : ragProgress.stage === 'generating' || ragProgress.stage === 'complete' ? (
                        <CheckCircle className="w-3 h-3 text-green-600" />
                      ) : (
                        <div className="w-3 h-3 rounded-full border-2 border-gray-300" />
                      )}
                      <span className="text-xs text-gray-600">분석</span>
                    </div>
                    <span className="text-gray-300">→</span>
                    <div className="flex items-center space-x-1">
                      {ragProgress.stage === 'generating' ? (
                        <Loader2 className="w-3 h-3 text-blue-600 animate-spin" />
                      ) : ragProgress.stage === 'complete' ? (
                        <CheckCircle className="w-3 h-3 text-green-600" />
                      ) : (
                        <div className="w-3 h-3 rounded-full border-2 border-gray-300" />
                      )}
                      <span className="text-xs text-gray-600">답변 생성</span>
                    </div>
                  </div>
                </div>
                <div className="text-xs text-gray-500">최대 30초</div>
              </div>
            </div>
          )}

          {ragResponse && (
            <div className="space-y-4 animate-in fade-in duration-500">
              <div className="bg-white p-4 rounded-lg border border-gray-200">
                <div className="flex items-start space-x-2 mb-2">
                  <Sparkles className="w-4 h-4 text-blue-600 mt-1 flex-shrink-0" />
                  <div className="flex-1">
                    <h4 className="font-semibold text-sm text-gray-700 mb-2">AI 답변:</h4>
                    <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                      {ragResponse.answer}
                    </p>
                  </div>
                </div>
                {ragResponse.usedRAG && (
                  <div className="mt-2 text-xs text-blue-600 flex items-center">
                    <Sparkles className="w-3 h-3 mr-1" />
                    Llama 3.2 1B 모델 기반 답변
                  </div>
                )}
              </div>

              {ragResponse.sources && ragResponse.sources.length > 0 && (
                <div>
                  <h4 className="font-semibold text-sm text-gray-700 mb-2">참고 문서:</h4>
                  <div className="space-y-2">
                    {ragResponse.sources.map((source, idx) => (
                      <div
                        key={source.id}
                        className="bg-white p-3 rounded border border-gray-200 hover:border-blue-300 transition-colors cursor-pointer"
                        onClick={() => {
                          const kb = data?.items.find((item) => item.id === source.id);
                          if (kb) handleView(kb);
                        }}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium text-sm text-gray-800">
                              {idx + 1}. {source.title}
                            </div>
                            <div className="text-xs text-gray-600 mt-1 line-clamp-2">
                              {source.content}
                            </div>
                          </div>
                          <div className="text-xs text-blue-600 font-medium ml-2">
                            {(source.similarity * 100).toFixed(0)}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* List */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="text-center py-8 text-gray-500">로딩 중...</div>
        ) : data && data.items.length > 0 ? (
          data.items.map((kb) => (
            <Card key={kb.id} data-testid={`kb-item-${kb.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{kb.title}</CardTitle>
                    <div className="flex items-center space-x-2 mt-2 text-sm text-gray-500">
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">
                        {kb.category}
                      </span>
                      {kb.department && (
                        <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-xs">
                          {kb.department}
                        </span>
                      )}
                      <span className="flex items-center">
                        <Eye className="w-3 h-3 mr-1" />
                        {kb.views}
                      </span>
                      <span>{formatDate(kb.createdAt)}</span>
                      <span>작성자: {kb.createdByUsername}</span>
                    </div>
                    {kb.tags && parseTags(kb.tags).length > 0 && (
                      <div className="flex items-center space-x-1 mt-2">
                        <Tag className="w-3 h-3 text-gray-400" />
                        {parseTags(kb.tags).map((tag, idx) => (
                          <span key={idx} className="text-xs text-gray-600 bg-gray-100 px-2 py-0.5 rounded">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleView(kb)}
                      data-testid={`button-view-kb-${kb.id}`}
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEditOpen(kb)}
                      data-testid={`button-edit-kb-${kb.id}`}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(kb.id)}
                      className="text-red-600"
                      data-testid={`button-delete-kb-${kb.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))
        ) : (
          <div className="text-center py-12 text-gray-500">
            <BookOpen className="w-12 h-12 mx-auto mb-2 text-gray-300" />
            <p>등록된 문서가 없습니다.</p>
          </div>
        )}
      </div>

      {/* View Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedKB?.title}</DialogTitle>
          </DialogHeader>
          {selectedKB && (
            <div className="space-y-4">
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">
                  {selectedKB.category}
                </span>
                {selectedKB.department && (
                  <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-xs">
                    {selectedKB.department}
                  </span>
                )}
                <span className="flex items-center">
                  <Eye className="w-3 h-3 mr-1" />
                  {selectedKB.views} 조회
                </span>
                <span>{formatDate(selectedKB.createdAt)}</span>
                <span>작성자: {selectedKB.createdByUsername}</span>
              </div>
              {selectedKB.tags && parseTags(selectedKB.tags).length > 0 && (
                <div className="flex items-center space-x-1">
                  <Tag className="w-3 h-3 text-gray-400" />
                  {parseTags(selectedKB.tags).map((tag, idx) => (
                    <span key={idx} className="text-xs text-gray-600 bg-gray-100 px-2 py-1 rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <div className="prose max-w-none">
                <p className="whitespace-pre-wrap">{selectedKB.content}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>문서 수정</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">제목</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                data-testid="input-edit-kb-title"
              />
            </div>
            <div>
              <label className="text-sm font-medium">카테고리</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger data-testid="select-edit-kb-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">내용</label>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="min-h-[200px]"
                data-testid="textarea-edit-kb-content"
              />
            </div>
            <div>
              <label className="text-sm font-medium">태그 (쉼표로 구분)</label>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                data-testid="input-edit-kb-tags"
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                취소
              </Button>
              <Button
                onClick={handleEdit}
                disabled={updateKBMutation.isPending}
                data-testid="button-submit-edit-kb"
              >
                {updateKBMutation.isPending ? "수정 중..." : "수정"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
