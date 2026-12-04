import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Brain, Image, Database, FileText, Plus, Trash2, RefreshCw, CheckCircle, AlertCircle, Calendar, List, Download, Globe } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";

interface AiModel {
  id: number;
  type: string;
  name: string;
  provider: string;
  version?: string;
  source: string;
  modelPathOrEndpoint: string;
  config?: string;
  status: string;
  enabled: number;
  validationMessage?: string;
  lastValidatedAt?: number;
  createdAt: number;
  updatedAt: number;
}

interface CompatibleModel {
  name: string;
  provider: string;
  version?: string;
  source: string;
  modelPathOrEndpoint: string;
  description: string;
  sizeInfo?: string;
  downloadUrl?: string;
}

interface ModelsResponse {
  success: boolean;
  models: AiModel[];
}

interface CatalogResponse {
  success: boolean;
  type: string;
  deploymentDate: string;
  models: CompatibleModel[];
}

interface ModelCatalog {
  llm: CompatibleModel[];
  clip: CompatibleModel[];
  ocr: CompatibleModel[];
  embedding: CompatibleModel[];
}

interface AvailableModelsResponse {
  success: boolean;
  deploymentDate: string;
  models: ModelCatalog;
}

interface RuntimeModelsResponse {
  success: boolean;
  models: {
    llm: {
      initialized: boolean;
      status: 'ready' | 'not_initialized' | 'missing';
      modelFileExists: boolean;
      modelName: string;
      modelPath: string;
      error?: string;
    };
  };
}

const modelFormSchema = z.object({
  type: z.enum(['llm', 'clip', 'ocr', 'embedding']),
  name: z.string().min(1, "모델명을 입력해주세요"),
  provider: z.string().min(1, "제공자를 입력해주세요"),
  version: z.string().optional(),
  source: z.enum(['local', 'remote']),
  modelPathOrEndpoint: z.string().min(1, "경로 또는 엔드포인트를 입력해주세요"),
});

type ModelFormValues = z.infer<typeof modelFormSchema>;

export default function AiModelManagement() {
  const { toast } = useToast();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isAvailableListOpen, setIsAvailableListOpen] = useState(false);
  const [deleteModelId, setDeleteModelId] = useState<number | null>(null);
  const [recommendedModels, setRecommendedModels] = useState<CompatibleModel[] | null>(null);
  const [deploymentDate, setDeploymentDate] = useState<string>("");
  const [availableModels, setAvailableModels] = useState<ModelCatalog | null>(null);
  const [availableDeploymentDate, setAvailableDeploymentDate] = useState<string>("");

  const form = useForm<ModelFormValues>({
    resolver: zodResolver(modelFormSchema),
    defaultValues: {
      type: 'llm',
      source: 'local',
    },
  });

  // AI 모델 목록 조회
  const { data: modelsData, isLoading } = useQuery<ModelsResponse>({
    queryKey: ['/api/ai-models'],
  });
  const { data: runtimeData } = useQuery<RuntimeModelsResponse>({
    queryKey: ['/api/admin/ai-models'],
  });

  // 모델 추가
  const addModelMutation = useMutation({
    mutationFn: async (modelData: ModelFormValues) => {
      return await apiRequest('/api/ai-models', 'POST', {
        ...modelData,
        enabled: 0,
      });
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/ai-models'] });
      setIsAddDialogOpen(false);
      form.reset();
      setRecommendedModels(null);
      
      toast({
        title: "성공",
        description: response.message || "정상적으로 처리가 되었습니다.",
      });
    },
    onError: async (error: any) => {
      // 호환 가능한 모델 리스트 로드
      if (error.recommendedModels) {
        const lines = error.recommendedModels.split('\n');
        const dateMatch = lines[0]?.match(/\((\d{4}-\d{2}-\d{2})/);
        if (dateMatch) {
          setDeploymentDate(dateMatch[1]);
        }
      }
      
      // 현재 선택된 타입의 호환 모델 리스트 가져오기
      const currentType = form.getValues('type');
      if (currentType) {
        try {
          const response: CatalogResponse = await apiRequest(`/api/ai-models/catalog/${currentType}`, 'GET');
          setRecommendedModels(response.models);
          setDeploymentDate(response.deploymentDate);
        } catch (e) {
          console.error("Failed to load compatible models:", e);
        }
      }
      
      toast({
        variant: "destructive",
        title: "추가 실패",
        description: error.message || "모델 추가에 실패했습니다.",
        duration: 5000,
      });
    },
  });

  // 모델 업데이트 (활성화/비활성화)
  const updateModelMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: number; enabled: number }) => {
      return await apiRequest(`/api/ai-models/${id}`, 'PATCH', { enabled });
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/ai-models'] });
      toast({
        title: "성공",
        description: response.message || "정상적으로 처리가 되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "업데이트 실패",
        description: error.message || "모델 상태 변경에 실패했습니다.",
      });
    },
  });

  // 모델 삭제
  const deleteModelMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/ai-models/${id}`, 'DELETE');
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/ai-models'] });
      setDeleteModelId(null);
      toast({
        title: "성공",
        description: response.message || "정상적으로 처리가 되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "삭제 실패",
        description: error.message || "모델 삭제에 실패했습니다.",
      });
    },
  });

  // 카탈로그 재초기화 (Docker minimal 환경용)
  const reinitCatalogMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/admin/ai-models/reinit-catalog', 'POST');
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/ai-models'] });
      toast({
        title: "성공",
        description: `${response.message} (총 ${response.totalModels}개 모델)`,
        duration: 5000,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "재초기화 실패",
        description: error.message || "카탈로그 재초기화에 실패했습니다.",
        duration: 5000,
      });
    },
  });

  // 호환 가능한 모델 목록 조회
  const loadCompatibleModels = async (type: string) => {
    try {
      const response: CatalogResponse = await apiRequest(`/api/ai-models/catalog/${type}`, 'GET');
      setRecommendedModels(response.models);
      setDeploymentDate(response.deploymentDate);
    } catch (error) {
      console.error("Failed to load compatible models:", error);
    }
  };

  const handleTypeChange = (type: string) => {
    form.setValue('type', type as 'llm' | 'clip' | 'ocr' | 'embedding');
    loadCompatibleModels(type);
  };

  const handleUseRecommended = (model: CompatibleModel) => {
    form.setValue('name', model.name);
    form.setValue('provider', model.provider);
    form.setValue('version', model.version || '');
    form.setValue('source', model.source as 'local' | 'remote');
    form.setValue('modelPathOrEndpoint', model.modelPathOrEndpoint);
  };

  const loadAvailableModels = async () => {
    try {
      const response: AvailableModelsResponse = await apiRequest('/api/ai-models/available-list', 'GET');
      setAvailableModels(response.models);
      setAvailableDeploymentDate(response.deploymentDate);
      setIsAvailableListOpen(true);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "조회 실패",
        description: error.message || "사용 가능한 모델 리스트를 불러오지 못했습니다.",
      });
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'llm': return <Brain className="w-5 h-5 text-purple-600" />;
      case 'clip': return <Image className="w-5 h-5 text-blue-600" />;
      case 'ocr': return <FileText className="w-5 h-5 text-orange-600" />;
      case 'embedding': return <Database className="w-5 h-5 text-green-600" />;
      default: return <Brain className="w-5 h-5 text-gray-600" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'compatible':
        return <Badge className="bg-green-500 flex items-center gap-1" data-testid={`badge-status-compatible`}>
          <CheckCircle className="w-3 h-3" />
          호환
        </Badge>;
      case 'incompatible':
        return <Badge className="bg-red-500 flex items-center gap-1" data-testid={`badge-status-incompatible`}>
          <AlertCircle className="w-3 h-3" />
          비호환
        </Badge>;
      default:
        return <Badge className="bg-gray-500" data-testid={`badge-status-pending`}>대기중</Badge>;
    }
  };

  const onSubmit = (values: ModelFormValues) => {
    addModelMutation.mutate(values);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  const models = modelsData?.models || [];

  const countAvailableModels = (catalog: ModelCatalog | null) => {
    if (!catalog) return 0;
    return catalog.llm.length + catalog.clip.length + catalog.ocr.length + catalog.embedding.length;
  };

  return (
    <div className="space-y-6">
      {runtimeData?.models.llm.status === 'missing' && (
        <Alert variant="destructive" data-testid="alert-local-llm-missing">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>로컬 LLM을 사용할 수 없습니다.</strong>{' '}
            {runtimeData.models.llm.error}
            <span className="mt-1 block text-xs">
              폐쇄망 RAG는 동작하지 않습니다. {runtimeData.models.llm.modelName} 파일과 LLAMA_MODEL_PATH 설정을 확인하세요.
            </span>
          </AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5" />
              AI 모델 관리
            </CardTitle>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => reinitCatalogMutation.mutate()}
                disabled={reinitCatalogMutation.isPending}
                data-testid="button-reinit-catalog"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${reinitCatalogMutation.isPending ? 'animate-spin' : ''}`} />
                카탈로그 재초기화
              </Button>
              <Button 
                variant="outline" 
                onClick={loadAvailableModels}
                data-testid="button-available-models"
              >
                <List className="w-4 h-4 mr-2" />
                사용 가능한 모델 리스트
              </Button>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-model">
                    <Plus className="w-4 h-4 mr-2" />
                    모델 추가
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>AI 모델 추가</DialogTitle>
                  <DialogDescription>
                    새로운 AI 모델을 추가합니다. 모델 타입을 선택하면 호환 가능한 모델 목록이 표시됩니다.
                  </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>모델 타입</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={(value) => {
                              field.onChange(value);
                              handleTypeChange(value);
                            }}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-model-type">
                                <SelectValue placeholder="타입 선택" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="llm">LLM (언어 모델)</SelectItem>
                              <SelectItem value="clip">CLIP (이미지 분석)</SelectItem>
                              <SelectItem value="ocr">OCR (문자 인식)</SelectItem>
                              <SelectItem value="embedding">Embedding (텍스트 임베딩)</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {recommendedModels && recommendedModels.length > 0 && (
                      <Alert>
                        <Calendar className="h-4 w-4" />
                        <AlertDescription>
                          <div className="font-semibold mb-2">
                            추천 모델 ({deploymentDate} 배포일 기준)
                          </div>
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {recommendedModels.map((model, idx) => (
                              <div key={idx} className="text-sm border rounded p-2 hover:bg-gray-50">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <div className="font-medium">{model.name}</div>
                                    <div className="text-gray-600 text-xs mt-1">{model.description}</div>
                                    <div className="text-gray-500 text-xs mt-1">
                                      제공자: {model.provider} | 크기: {model.sizeInfo}
                                    </div>
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleUseRecommended(model)}
                                    data-testid={`button-use-recommended-${idx}`}
                                  >
                                    사용
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </AlertDescription>
                      </Alert>
                    )}

                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>모델명</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="예: Llama 3.2 1B Instruct" data-testid="input-model-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="provider"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>제공자</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="예: meta, xenova" data-testid="input-provider" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="version"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>버전 (선택)</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="예: Q4_K_M" data-testid="input-version" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="source"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>소스 타입</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger data-testid="select-source">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="local">로컬</SelectItem>
                              <SelectItem value="remote">원격</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="modelPathOrEndpoint"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>경로 또는 엔드포인트</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="예: /app/models/llama/model.gguf 또는 https://api.example.com"
                              data-testid="input-path"
                            />
                          </FormControl>
                          <FormDescription>
                            로컬: 파일 경로, 원격: API URL
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsAddDialogOpen(false)}
                        data-testid="button-cancel-add"
                      >
                        취소
                      </Button>
                      <Button
                        type="submit"
                        disabled={addModelMutation.isPending}
                        data-testid="button-submit-add"
                      >
                        {addModelMutation.isPending ? (
                          <>
                            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                            추가 중...
                          </>
                        ) : (
                          '추가'
                        )}
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {models.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              등록된 AI 모델이 없습니다. 모델을 추가해주세요.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>타입</TableHead>
                  <TableHead>모델명</TableHead>
                  <TableHead>제공자</TableHead>
                  <TableHead>버전</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>활성화</TableHead>
                  <TableHead className="text-right">작업</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {models.map((model) => (
                  <TableRow key={model.id} data-testid={`row-model-${model.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getTypeIcon(model.type)}
                        <span className="uppercase text-sm font-medium">{model.type}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{model.name}</div>
                        <div className="text-xs text-gray-500 truncate max-w-xs" title={model.modelPathOrEndpoint}>
                          {model.modelPathOrEndpoint}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{model.provider}</TableCell>
                    <TableCell>{model.version || '-'}</TableCell>
                    <TableCell>{getStatusBadge(model.status)}</TableCell>
                    <TableCell>
                      <Switch
                        checked={model.enabled === 1}
                        onCheckedChange={(checked) => {
                          updateModelMutation.mutate({
                            id: model.id,
                            enabled: checked ? 1 : 0,
                          });
                        }}
                        data-testid={`switch-enabled-${model.id}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteModelId(model.id)}
                        disabled={deleteModelMutation.isPending}
                        data-testid={`button-delete-${model.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 삭제 확인 다이얼로그 */}
      <AlertDialog open={deleteModelId !== null} onOpenChange={() => setDeleteModelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>모델 삭제 확인</AlertDialogTitle>
            <AlertDialogDescription>
              이 모델을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteModelId && deleteModelMutation.mutate(deleteModelId)}
              className="bg-red-600 hover:bg-red-700"
              data-testid="button-confirm-delete"
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 사용 가능한 모델 리스트 다이얼로그 */}
      <Dialog open={isAvailableListOpen} onOpenChange={setIsAvailableListOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <List className="w-5 h-5" />
              사용 가능한 AI 모델 리스트 ({countAvailableModels(availableModels)}개)
            </DialogTitle>
            <DialogDescription>
              {availableDeploymentDate && `배포일: ${availableDeploymentDate}`}
              <br />
              오프라인 빌드에 포함된 모델은 별도 다운로드 없이 사용 가능합니다.
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto">
            {availableModels && (
              <Tabs defaultValue="llm" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="llm" className="flex items-center gap-2">
                    <Brain className="w-4 h-4" />
                    LLM ({availableModels.llm.length})
                  </TabsTrigger>
                  <TabsTrigger value="clip" className="flex items-center gap-2">
                    <Image className="w-4 h-4" />
                    CLIP ({availableModels.clip.length})
                  </TabsTrigger>
                  <TabsTrigger value="ocr" className="flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    OCR ({availableModels.ocr.length})
                  </TabsTrigger>
                  <TabsTrigger value="embedding" className="flex items-center gap-2">
                    <Database className="w-4 h-4" />
                    Embedding ({availableModels.embedding.length})
                  </TabsTrigger>
                </TabsList>
                
                {(['llm', 'clip', 'ocr', 'embedding'] as const).map((type) => (
                  <TabsContent key={type} value={type} className="space-y-3 mt-4">
                    {availableModels[type].length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        사용 가능한 {type.toUpperCase()} 모델이 없습니다.
                      </div>
                    ) : (
                      availableModels[type].map((model, idx) => (
                        <Card key={idx} className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h3 className="font-semibold text-lg">{model.name}</h3>
                                <Badge variant={model.source === 'local' ? 'default' : 'secondary'}>
                                  {model.source === 'local' ? (
                                    <>
                                      <Download className="w-3 h-3 mr-1" />
                                      로컬
                                    </>
                                  ) : (
                                    <>
                                      <Globe className="w-3 h-3 mr-1" />
                                      원격
                                    </>
                                  )}
                                </Badge>
                                <Badge variant="outline">{model.sizeInfo}</Badge>
                              </div>
                              <p className="text-sm text-gray-600 mb-2">{model.description}</p>
                              <div className="flex gap-4 text-xs text-gray-500">
                                <span>제공자: <strong>{model.provider}</strong></span>
                                {model.version && <span>버전: <strong>{model.version}</strong></span>}
                              </div>
                              <div className="text-xs text-gray-400 mt-2 font-mono truncate">
                                {model.modelPathOrEndpoint}
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))
                    )}
                  </TabsContent>
                ))}
              </Tabs>
            )}
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsAvailableListOpen(false)}
              data-testid="button-close-available-models"
            >
              닫기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
