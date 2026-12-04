// AI 모델 카탈로그 - 호환 가능한 모델 리스트 (배포일 기준)
export const DEPLOYMENT_DATE = '2025-10-24';

export interface CompatibleModel {
  name: string;
  provider: string;
  version?: string;
  source: 'local' | 'remote';
  modelPathOrEndpoint: string;
  description: string;
  sizeInfo?: string;
  downloadUrl?: string;
  config?: Record<string, any>;
}

export interface ModelCatalog {
  llm: CompatibleModel[];
  clip: CompatibleModel[];
  ocr: CompatibleModel[];
  embedding: CompatibleModel[];
}

// 오프라인 빌드에 포함되는 모델만 (실제 다운로드됨)
export const COMPATIBLE_MODELS: ModelCatalog = {
  llm: [
    {
      name: 'Qwen 2.5 3B Instruct',
      provider: 'alibaba',
      version: 'Q4_K_M',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/qwen2.5-3b-instruct-q4_k_m.gguf',
      description: '오프라인 RAG 시스템용 고성능 LLM (3B 파라미터, 한국어 최적화, 4bit 양자화)',
      sizeInfo: '~2.0GB',
      downloadUrl: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF',
      config: {
        contextSize: 32768,
        gpuLayers: 0,
        threads: 6,
      },
    },
    {
      name: 'Qwen 2.5 7B Instruct',
      provider: 'alibaba',
      version: 'Q4_K_M',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/qwen2.5-7b-instruct-q4_k_m.gguf',
      description: 'Installer-selected multilingual local LLM (7B parameters, 4bit quantized)',
      sizeInfo: '~5.0GB',
      downloadUrl: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct-GGUF',
      config: { contextSize: 32768, gpuLayers: 0, threads: 6 },
    },
    {
      name: 'Llama 3.1 8B Instruct',
      provider: 'meta',
      version: 'Q4_K_M',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf',
      description: 'Optional manually selected local LLM (8B maximum, 4bit quantized)',
      sizeInfo: '~6.0GB',
      downloadUrl: 'https://huggingface.co/bartowski/Meta-Llama-3.1-8B-Instruct-GGUF',
      config: { contextSize: 32768, gpuLayers: 0, threads: 6 },
    },
  ],
  clip: [
    {
      name: 'CLIP ViT-Base-Patch32',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/clip-vit-base-patch32',
      description: '오프라인 이미지 분석/임베딩 모델 (비양자화)',
      sizeInfo: '~150MB',
      downloadUrl: 'https://huggingface.co/Xenova/clip-vit-base-patch32',
      config: {
        quantized: false,
      },
    },
  ],
  ocr: [],
  embedding: [
    {
      name: 'MobileBERT MNLI',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/mobilebert-uncased-mnli',
      description: '오프라인 텍스트 분류 모델 (Zero-shot Classification)',
      sizeInfo: '~100MB',
      downloadUrl: 'https://huggingface.co/Xenova/mobilebert-uncased-mnli',
      config: {
        taskType: 'zero-shot-classification',
      },
    },
    {
      name: 'all-MiniLM-L6-v2',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/all-MiniLM-L6-v2',
      description: '오프라인 텍스트 임베딩 모델 (384차원)',
      sizeInfo: '~23MB',
      downloadUrl: 'https://huggingface.co/Xenova/all-MiniLM-L6-v2',
      config: {
        dimensions: 384,
      },
    },
  ],
};

// 사용 가능한 전체 모델 리스트 (17개) - 관리자 참고용
export const AVAILABLE_MODELS: ModelCatalog = {
  llm: [
    {
      name: 'Qwen 2.5 3B Instruct',
      provider: 'alibaba',
      version: 'Q4_K_M',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/qwen2.5-3b-instruct-q4_k_m.gguf',
      description: '오프라인 RAG용 고성능 LLM (오프라인 빌드 포함, 한국어 최적화)',
      sizeInfo: '~2.0GB',
    },
    {
      name: 'Llama 3.2 1B Instruct',
      provider: 'meta',
      version: 'Q4_K_M',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/llama-3.2-1b-instruct-q4_k_m.gguf',
      description: '오프라인 RAG용 경량 LLM (이전 버전)',
      sizeInfo: '~670MB',
    },
    {
      name: 'Llama 3.1 8B Instruct',
      provider: 'meta',
      version: 'Q4_K_M',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf',
      description: '중급 성능 LLM (8B 파라미터, 별도 다운로드 필요)',
      sizeInfo: '~4.7GB',
    },
    {
      name: 'Mistral 7B Instruct',
      provider: 'mistral',
      version: 'v0.3 Q4_0',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/mistral-7b-instruct-v0.3.Q4_0.gguf',
      description: 'Mistral AI의 효율적인 7B 모델 (별도 다운로드)',
      sizeInfo: '~4.1GB',
    },
    {
      name: 'Qwen2.5 7B Instruct',
      provider: 'alibaba',
      version: 'Q4_K_M',
      source: 'local',
      modelPathOrEndpoint: '/app/models/llama/qwen2.5-7b-instruct-q4_k_m.gguf',
      description: '다국어 지원 모델, 한국어 우수 (별도 다운로드)',
      sizeInfo: '~4.4GB',
    },
    {
      name: 'Gemini 2.5 Pro',
      provider: 'google',
      version: '2.5',
      source: 'remote',
      modelPathOrEndpoint: 'gemini-2.5-pro',
      description: 'Google AI 고성능 멀티모달 (온라인 전용, API Key 필요)',
      sizeInfo: 'API',
    },
    {
      name: 'Gemini 2.5 Flash',
      provider: 'google',
      version: '2.5',
      source: 'remote',
      modelPathOrEndpoint: 'gemini-2.5-flash',
      description: 'Google AI 경량 빠른 모델 (온라인 전용, API Key 필요)',
      sizeInfo: 'API',
    },
  ],
  clip: [
    {
      name: 'CLIP ViT-Base-Patch32',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/clip-vit-base-patch32',
      description: '이미지 분석/임베딩 모델 (오프라인 빌드 포함)',
      sizeInfo: '~150MB',
    },
    {
      name: 'CLIP ViT-Large-Patch14',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/clip-vit-large-patch14',
      description: '고성능 이미지 분류 모델 (별도 다운로드)',
      sizeInfo: '~350MB',
    },
    {
      name: 'KoCLIP ViT-L/14',
      provider: 'google',
      version: 'v1.0',
      source: 'remote',
      modelPathOrEndpoint: 'https://koclip.replit.app/api/search',
      description: '한국어 최적화 이미지 검색 (온라인 전용)',
      sizeInfo: 'API',
    },
  ],
  ocr: [
    {
      name: 'Tesseract Korean-English',
      provider: 'tesseract',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'kor+eng',
      description: '한글/영문 OCR (Tesseract.js 내장)',
      sizeInfo: '~50MB',
    },
    {
      name: 'Tesseract Multilingual',
      provider: 'tesseract',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'eng+jpn+chi_sim',
      description: '다국어 OCR - 영어/일본어/중국어 (Tesseract.js)',
      sizeInfo: '~120MB',
    },
    {
      name: 'PaddleOCR Korean',
      provider: 'paddlepaddle',
      version: 'v3',
      source: 'local',
      modelPathOrEndpoint: '/app/models/paddleocr/korean',
      description: 'PaddlePaddle 한국어 특화 OCR (별도 설치)',
      sizeInfo: '~30MB',
    },
  ],
  embedding: [
    {
      name: 'MobileBERT MNLI',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/mobilebert-uncased-mnli',
      description: '텍스트 분류 모델 (오프라인 빌드 포함)',
      sizeInfo: '~100MB',
    },
    {
      name: 'all-MiniLM-L6-v2',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/all-MiniLM-L6-v2',
      description: '경량 임베딩 모델 384차원 (오프라인 빌드 포함)',
      sizeInfo: '~23MB',
    },
    {
      name: 'all-MiniLM-L12-v2',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/all-MiniLM-L12-v2',
      description: '중급 임베딩 384차원, 정확도 향상 (별도 다운로드)',
      sizeInfo: '~45MB',
    },
    {
      name: 'BGE-small-ko',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/bge-small-ko-v1.5',
      description: '한국어 특화 임베딩 512차원 (별도 다운로드)',
      sizeInfo: '~80MB',
    },
    {
      name: 'multilingual-e5-small',
      provider: 'xenova',
      version: 'latest',
      source: 'local',
      modelPathOrEndpoint: 'Xenova/multilingual-e5-small',
      description: '다국어 임베딩 384차원 (별도 다운로드)',
      sizeInfo: '~120MB',
    },
  ],
};

export function getCompatibleModelsByType(type: string): CompatibleModel[] {
  const modelType = type.toLowerCase();
  
  if (modelType in COMPATIBLE_MODELS) {
    return COMPATIBLE_MODELS[modelType as keyof ModelCatalog];
  }
  
  return [];
}

export function getModelRecommendationMessage(type: string): string {
  const models = getCompatibleModelsByType(type);
  
  if (models.length === 0) {
    return `지원하지 않는 모델 타입입니다.`;
  }
  
  const modelList = models
    .map((m, idx) => 
      `${idx + 1}. ${m.name} (${m.provider}) - ${m.description} [${m.sizeInfo || 'N/A'}]`
    )
    .join('\n');
  
  return `추가가 가능한 ${type.toUpperCase()} 모델 리스트 (${DEPLOYMENT_DATE} 배포일 기준):\n\n${modelList}`;
}

// DB에 기본 AI 모델 초기화 (서버 시작 시 자동 실행)
export async function initializeDefaultAiModels(storage: any): Promise<void> {
  try {
    console.log('[ModelCatalog] Initializing default AI models...');
    
    // 이미 등록된 모델 확인
    const existingModels = await storage.getAiModels({});
    const existingModelKeys = new Set(
      existingModels.map((m: any) => `${m.type}:${m.name}`)
    );
    
    let addedCount = 0;
    
    // 각 타입별로 기본 모델 등록
    for (const [type, models] of Object.entries(COMPATIBLE_MODELS)) {
      for (const model of models) {
        const modelKey = `${type}:${model.name}`;
        
        // 이미 등록된 모델은 스킵
        if (existingModelKeys.has(modelKey)) {
          continue;
        }
        
        // 새 모델 등록
        await storage.createAiModel({
          type,
          name: model.name,
          provider: model.provider,
          version: model.version || 'latest',
          source: model.source,
          modelPathOrEndpoint: model.modelPathOrEndpoint,
          config: model.config ? JSON.stringify(model.config) : null,
          status: 'compatible',
          enabled: 0, // 기본적으로 비활성화
          validationMessage: `호환 가능한 모델 (배포일: ${DEPLOYMENT_DATE})`,
          lastValidatedAt: Math.floor(Date.now() / 1000),
        });
        
        addedCount++;
        console.log(`[ModelCatalog] Added ${type} model: ${model.name}`);
      }
    }
    
    if (addedCount > 0) {
      console.log(`[ModelCatalog] ✓ Successfully added ${addedCount} default AI models`);
    } else {
      console.log('[ModelCatalog] ✓ All default models already registered');
    }
  } catch (error) {
    console.error('[ModelCatalog] Failed to initialize default AI models:', error);
    throw error;
  }
}
