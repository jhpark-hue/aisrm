import fs from 'fs/promises';
import path from 'path';
import { getCompatibleModelsByType, getModelRecommendationMessage } from './modelCatalog.js';
import type { InsertAiModel } from '@shared/schema';

export interface ValidationResult {
  isValid: boolean;
  status: 'compatible' | 'incompatible' | 'pending';
  message: string;
  recommendedModels?: string;
}

async function checkFileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function getFileSize(filePath: string): Promise<number> {
  try {
    const stats = await fs.stat(filePath);
    return stats.size;
  } catch {
    return 0;
  }
}

async function validateLLMModel(modelData: InsertAiModel): Promise<ValidationResult> {
  const { source, modelPathOrEndpoint } = modelData;
  
  if (source === 'local') {
    const fileExists = await checkFileExists(modelPathOrEndpoint);
    
    if (!fileExists) {
      return {
        isValid: false,
        status: 'incompatible',
        message: `모델 파일을 찾을 수 없습니다: ${modelPathOrEndpoint}`,
        recommendedModels: getModelRecommendationMessage('llm'),
      };
    }
    
    const ext = path.extname(modelPathOrEndpoint).toLowerCase();
    if (ext !== '.gguf') {
      return {
        isValid: false,
        status: 'incompatible',
        message: 'LLM 모델은 GGUF 형식(.gguf)이어야 합니다.',
        recommendedModels: getModelRecommendationMessage('llm'),
      };
    }
    
    const fileSize = await getFileSize(modelPathOrEndpoint);
    const fileSizeMB = Math.round(fileSize / (1024 * 1024));
    
    if (fileSize === 0) {
      return {
        isValid: false,
        status: 'incompatible',
        message: '모델 파일이 비어있습니다.',
        recommendedModels: getModelRecommendationMessage('llm'),
      };
    }
    
    return {
      isValid: true,
      status: 'compatible',
      message: `모델 파일이 확인되었습니다 (크기: ${fileSizeMB}MB). 정상적으로 처리가 되었습니다.`,
    };
  } else {
    return {
      isValid: true,
      status: 'compatible',
      message: '원격 LLM API 엔드포인트가 설정되었습니다. 정상적으로 처리가 되었습니다.',
    };
  }
}

async function validateCLIPModel(modelData: InsertAiModel): Promise<ValidationResult> {
  const { source, modelPathOrEndpoint, provider } = modelData;
  
  if (source === 'remote') {
    if (!modelPathOrEndpoint.startsWith('http://') && !modelPathOrEndpoint.startsWith('https://')) {
      return {
        isValid: false,
        status: 'incompatible',
        message: '원격 모델은 유효한 HTTP/HTTPS URL이어야 합니다.',
        recommendedModels: getModelRecommendationMessage('clip'),
      };
    }
    
    return {
      isValid: true,
      status: 'compatible',
      message: '원격 CLIP API 엔드포인트가 설정되었습니다. 정상적으로 처리가 되었습니다.',
    };
  }
  
  if (provider === 'xenova') {
    if (!modelPathOrEndpoint.startsWith('Xenova/')) {
      return {
        isValid: false,
        status: 'incompatible',
        message: 'Xenova 모델은 "Xenova/" 접두사로 시작해야 합니다.',
        recommendedModels: getModelRecommendationMessage('clip'),
      };
    }
    
    return {
      isValid: true,
      status: 'compatible',
      message: 'Xenova CLIP 모델이 확인되었습니다. 정상적으로 처리가 되었습니다.',
    };
  }
  
  return {
    isValid: true,
    status: 'compatible',
    message: 'CLIP 모델이 등록되었습니다. 정상적으로 처리가 되었습니다.',
  };
}

async function validateOCRModel(modelData: InsertAiModel): Promise<ValidationResult> {
  const { source, modelPathOrEndpoint, provider } = modelData;
  
  if (provider === 'xenova') {
    if (!modelPathOrEndpoint.startsWith('Xenova/')) {
      return {
        isValid: false,
        status: 'incompatible',
        message: 'Xenova 모델은 "Xenova/" 접두사로 시작해야 합니다.',
        recommendedModels: getModelRecommendationMessage('ocr'),
      };
    }
    
    return {
      isValid: true,
      status: 'compatible',
      message: 'Xenova OCR 모델이 확인되었습니다. 정상적으로 처리가 되었습니다.',
    };
  }
  
  if (source === 'local') {
    const fileExists = await checkFileExists(modelPathOrEndpoint);
    
    if (!fileExists) {
      return {
        isValid: false,
        status: 'incompatible',
        message: `모델 파일을 찾을 수 없습니다: ${modelPathOrEndpoint}`,
        recommendedModels: getModelRecommendationMessage('ocr'),
      };
    }
    
    return {
      isValid: true,
      status: 'compatible',
      message: '로컬 OCR 모델이 확인되었습니다. 정상적으로 처리가 되었습니다.',
    };
  }
  
  return {
    isValid: true,
    status: 'compatible',
    message: 'OCR 모델이 등록되었습니다. 정상적으로 처리가 되었습니다.',
  };
}

async function validateEmbeddingModel(modelData: InsertAiModel): Promise<ValidationResult> {
  const { source, modelPathOrEndpoint, provider } = modelData;
  
  if (provider === 'xenova') {
    if (!modelPathOrEndpoint.startsWith('Xenova/')) {
      return {
        isValid: false,
        status: 'incompatible',
        message: 'Xenova 모델은 "Xenova/" 접두사로 시작해야 합니다.',
        recommendedModels: getModelRecommendationMessage('embedding'),
      };
    }
    
    return {
      isValid: true,
      status: 'compatible',
      message: 'Xenova 임베딩 모델이 확인되었습니다. 정상적으로 처리가 되었습니다.',
    };
  }
  
  if (source === 'local') {
    const fileExists = await checkFileExists(modelPathOrEndpoint);
    
    if (!fileExists) {
      return {
        isValid: false,
        status: 'incompatible',
        message: `모델 디렉토리를 찾을 수 없습니다: ${modelPathOrEndpoint}`,
        recommendedModels: getModelRecommendationMessage('embedding'),
      };
    }
    
    return {
      isValid: true,
      status: 'compatible',
      message: '로컬 임베딩 모델이 확인되었습니다. 정상적으로 처리가 되었습니다.',
    };
  }
  
  return {
    isValid: true,
    status: 'compatible',
    message: '임베딩 모델이 등록되었습니다. 정상적으로 처리가 되었습니다.',
  };
}

export async function validateAiModel(modelData: InsertAiModel): Promise<ValidationResult> {
  const { type } = modelData;
  
  const compatibleModels = getCompatibleModelsByType(type);
  if (compatibleModels.length === 0) {
    return {
      isValid: false,
      status: 'incompatible',
      message: `지원하지 않는 모델 타입입니다: ${type}`,
    };
  }
  
  switch (type.toLowerCase()) {
    case 'llm':
      return validateLLMModel(modelData);
    case 'clip':
      return validateCLIPModel(modelData);
    case 'ocr':
      return validateOCRModel(modelData);
    case 'embedding':
      return validateEmbeddingModel(modelData);
    default:
      return {
        isValid: false,
        status: 'incompatible',
        message: `지원하지 않는 모델 타입입니다: ${type}`,
        recommendedModels: '지원되는 타입: llm, clip, ocr, embedding',
      };
  }
}
