import fs from "fs";
import { getLlama, LlamaChatSession } from "node-llama-cpp";
import { getLocalLlmPath, LOCAL_LLM_NAME } from "./localLlmConfig.js";

let modelInstance: any = null;
let contextInstance: any = null;
let initializationPromise: Promise<void> | null = null;
let initializationFailed: boolean = false;
let failureReason: string = "";

export interface LLMConfig {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
}

export async function initializeLLM() {
  // 이미 초기화되었으면 바로 리턴
  if (modelInstance && contextInstance) {
    return;
  }

  // 이전에 초기화 실패했으면 다시 시도하지 않음
  if (initializationFailed) {
    return;
  }

  // 초기화 중이면 기존 Promise를 리턴 (중복 초기화 방지)
  if (initializationPromise) {
    console.log('[LLM] Initialization already in progress, waiting...');
    return initializationPromise;
  }

  // 새로운 초기화 시작
  initializationPromise = (async () => {
    try {
      const modelPath = getLocalLlmPath();
      
      // 모델 파일 존재 여부 먼저 확인
      if (!fs.existsSync(modelPath)) {
        initializationFailed = true;
        failureReason = `Local LLM model file is missing: ${modelPath}`;
        console.error(`[LLM] LOCAL MODEL UNAVAILABLE: ${failureReason}. Offline RAG will not work.`);
        initializationPromise = null;
        return;
      }
      
      console.log(`[LLM] Initializing ${LOCAL_LLM_NAME}...`);
      const llama = await getLlama();
      console.log('[LLM] Loading model from:', modelPath);

      modelInstance = await llama.loadModel({ modelPath });

      contextInstance = await modelInstance.createContext({
        threads: 6,
        contextSize: 4096,
        batchSize: 1024,
      });

      console.log('[LLM] Model initialized successfully');
    } catch (error) {
      console.error('[LLM] Failed to initialize model:', error);
      initializationFailed = true;
      failureReason = error instanceof Error ? error.message : 'Unknown error';
      initializationPromise = null;
    }
  })();

  return initializationPromise;
}

export async function generateResponse(
  systemPrompt: string,
  userPrompt: string,
  config: LLMConfig = {}
): Promise<string> {
  if (!modelInstance || !contextInstance) {
    await initializeLLM();
  }
  if (!contextInstance) {
    throw new Error(failureReason || "Local LLM is not available");
  }

  const {
    temperature = 0.7,
    maxTokens = 512,
    topP = 0.9,
  } = config;

  const sequence = contextInstance.getSequence();

  try {
    const session = new LlamaChatSession({ contextSequence: sequence });
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;
    
    return await session.prompt(fullPrompt, { temperature, maxTokens, topP });
  } catch (error) {
    console.error('[LLM] Generation error:', error);
    throw new Error(`LLM generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    await sequence.dispose();
  }
}

export async function streamResponse(
  systemPrompt: string,
  userPrompt: string,
  onToken: (token: string) => void,
  config: LLMConfig = {}
): Promise<string> {
  if (!modelInstance || !contextInstance) {
    await initializeLLM();
  }
  if (!contextInstance) {
    throw new Error(failureReason || "Local LLM is not available");
  }

  const {
    temperature = 0.7,
    maxTokens = 512,
    topP = 0.9,
  } = config;

  const sequence = contextInstance.getSequence();
  let fullResponse = '';

  try {
    const session = new LlamaChatSession({ contextSequence: sequence });
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;

    await session.prompt(fullPrompt, {
      temperature,
      maxTokens,
      topP,
      onTextChunk(chunk) {
        fullResponse += chunk;
        onToken(chunk);
      },
    });

    return fullResponse;
  } catch (error) {
    console.error('[LLM] Streaming error:', error);
    throw new Error(`LLM streaming failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    await sequence.dispose();
  }
}

export function isLLMInitialized(): boolean {
  return modelInstance !== null && contextInstance !== null;
}

export function getLLMStatus() {
  const modelPath = getLocalLlmPath();
  const modelFileExists = fs.existsSync(modelPath);
  
  return {
    initialized: isLLMInitialized(),
    available: isLLMInitialized(),
    status: isLLMInitialized() ? "ready" : modelFileExists ? "not_initialized" : "missing",
    modelFileExists,
    error: failureReason || (!modelFileExists ? `로컬 모델 파일을 찾을 수 없습니다: ${modelPath}` : undefined),
    modelName: LOCAL_LLM_NAME,
    modelPath: modelPath,
    modelType: "gguf",
    contextSize: 4096,
    batchSize: 1024,
    threads: 6,
    capabilities: ["text-generation", "RAG", "chat", "multilingual", "korean-optimized"],
  };
}

export async function reinitializeLLM() {
  // 기존 인스턴스 정리
  if (contextInstance) {
    try {
      await contextInstance.dispose?.();
    } catch (err) {
      console.warn('[LLM] Context disposal warning:', err);
    }
  }
  
  modelInstance = null;
  contextInstance = null;
  initializationFailed = false;
  failureReason = "";
  initializationPromise = null;
  
  // 재초기화
  await initializeLLM();
  
  return getLLMStatus();
}

/**
 * Health check: Verify LLM is initialized and ready
 * Lightweight check - does not perform actual inference to avoid sequence exhaustion
 * @returns Object with availability status and response time
 */
export async function healthCheck(): Promise<{ available: boolean; responseTimeMs: number; error?: string }> {
  const startTime = Date.now();
  
  try {
    // Check if already initialized
    if (isLLMInitialized()) {
      return {
        available: true,
        responseTimeMs: Date.now() - startTime
      };
    }

    // Check if initialization already failed (don't retry)
    if (initializationFailed) {
      return {
        available: false,
        responseTimeMs: Date.now() - startTime,
        error: failureReason || 'LLM initialization previously failed'
      };
    }

    // Not initialized - try to initialize (lazy loading)
    await initializeLLM();
    
    if (isLLMInitialized()) {
      return {
        available: true,
        responseTimeMs: Date.now() - startTime
      };
    } else {
      return {
        available: false,
        responseTimeMs: Date.now() - startTime,
        error: failureReason || 'Initialization completed but model not ready'
      };
    }
  } catch (error) {
    const responseTimeMs = Date.now() - startTime;
    return {
      available: false,
      responseTimeMs,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}
