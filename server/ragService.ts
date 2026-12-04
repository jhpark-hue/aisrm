import { searchKnowledgeBase, type SearchResult } from './milvus.js';
import { generateResponse, initializeLLM, isLLMInitialized } from './llmService.js';
import type { IStorage } from './storage.js';
import type { KnowledgeBase } from '../shared/schema.js';

export interface RAGResponse {
  answer: string;
  sources: Array<{
    id: number;
    title: string;
    content: string;
    similarity: number;
  }>;
  usedRAG: boolean;
}

const RAG_SYSTEM_PROMPT = `제공된 문서를 바탕으로 질문에 답변하세요.

답변 형식:
- 첫 문장: "[질문 내용 요약]에 대해 답변드리겠습니다."
- 본문: 구체적인 답변 (500자 이내로 간결하게)
- 마지막: 참고한 문서 정보 (예: "참고: [문서명]")

작성 규칙:
1. 제공된 문서 내용만 사용
2. 문서에 없는 내용은 "제공된 문서에서 해당 정보를 찾을 수 없습니다" 명시
3. 명확하고 간결하게 작성
4. 한국어로 답변`;

// 30초 타임아웃 래퍼 함수 (타이머 정리 포함)
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> {
  let timeoutId: NodeJS.Timeout | undefined;
  
  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(errorMessage)), timeoutMs);
  });
  
  try {
    return await Promise.race([
      promise.then(result => {
        if (timeoutId) clearTimeout(timeoutId);
        return result;
      }),
      timeoutPromise
    ]);
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    throw error;
  }
}

export async function generateRAGResponse(
  query: string,
  storage: IStorage,
  topK: number = 5,
  userDepartment?: string | null
): Promise<RAGResponse> {
  try {
    // 전체 프로세스에 30초 타임아웃 적용
    return await withTimeout(
      generateRAGResponseInternal(query, storage, topK, userDepartment),
      30000,
      'RAG 응답 생성 시간이 30초를 초과했습니다. 질문을 더 간단하게 작성하거나 다시 시도해주세요.'
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('30초를 초과')) {
      throw error;
    }
    console.error('[RAG] Error generating response:', error);
    throw new Error(`RAG 시스템 오류: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function generateRAGResponseInternal(
  query: string,
  storage: IStorage,
  topK: number = 5,
  userDepartment?: string | null
): Promise<RAGResponse> {
  try {
    const startTime = Date.now();
    
    if (!isLLMInitialized()) {
      console.log('[RAG] Initializing LLM on first request...');
      await initializeLLM();
    }

    console.log('[RAG] [1/3] Searching knowledge base for:', query, userDepartment ? `(Department: ${userDepartment})` : '(All departments)');
    let searchResults = await searchKnowledgeBase(query, topK);
    console.log(`[RAG] Vector search completed in ${Date.now() - startTime}ms`);
    let knowledgeBaseItems: KnowledgeBase[] = [];
    let usedVectorSearch = true;

    if (!searchResults || searchResults.length === 0) {
      console.log('[RAG] Vector search failed, falling back to text search');
      
      const textSearchResult = await storage.getKnowledgeBases({
        search: query,
        department: userDepartment || undefined,
        limit: topK,
        offset: 0,
      });
      
      if (!textSearchResult.items || textSearchResult.items.length === 0) {
        console.log('[RAG] No documents found, using LLM-only response');
        
        const llmSystemPrompt = `등록된 문서가 없으므로 일반적인 지식을 바탕으로 간단히 답변하세요.

답변 형식:
- 첫 문장: "등록된 문서가 없어 일반 지식을 바탕으로 답변드립니다."
- 본문: 간결한 답변 (3-4문장 이내)

작성 규칙:
- 간결하고 명확하게 작성
- 확실하지 않은 내용은 추측하지 않기
- 한국어로 답변`;

        try {
          const llmAnswer = await generateResponse(llmSystemPrompt, `사용자 질문: ${query}`, {
            temperature: 0.7,
            maxTokens: 150,
            topP: 0.9,
          });

          return { answer: llmAnswer, sources: [], usedRAG: false };
        } catch (llmError) {
          console.error('[RAG] LLM fallback error:', llmError);
          return {
            answer: '죄송합니다. 관련된 문서를 찾을 수 없으며, AI 답변 생성에도 실패했습니다. 질문을 다르게 표현하거나 더 구체적으로 작성해주세요.',
            sources: [],
            usedRAG: false,
          };
        }
      }
      
      knowledgeBaseItems = textSearchResult.items;
      usedVectorSearch = false;
    } else {
      console.log('[RAG] [2/3] Analyzing documents...');
      const kbIds = Array.from(new Set(searchResults.map((r: SearchResult) => r.kbId)));
      
      for (const id of kbIds) {
        const result = await storage.getKnowledgeBase(id);
        if (result) {
          if (userDepartment) {
            if (result.department === userDepartment || result.department === null) {
              knowledgeBaseItems.push(result);
            }
          } else {
            knowledgeBaseItems.push(result);
          }
        }
      }
    }

    const context = knowledgeBaseItems
      .map((kb: KnowledgeBase, idx: number) => {
        let contentText = '';
        
        if (usedVectorSearch && searchResults && searchResults.length > 0) {
          const relevantChunks = searchResults
            .filter((r: SearchResult) => r.kbId === kb.id)
            .map((r: SearchResult) => r.text)
            .join('\n\n');
          contentText = relevantChunks || kb.content;
        } else {
          contentText = kb.content.substring(0, 1000);
        }
        
        return `[문서 ${idx + 1}: ${kb.title}]\n카테고리: ${kb.category}\n내용:\n${contentText}`;
      })
      .join('\n\n---\n\n');

    const userPrompt = `참고 문서:
${context}

사용자 질문: ${query}`;

    console.log('[RAG] [3/3] Generating answer with LLM...');
    const llmStartTime = Date.now();
    const answer = await generateResponse(RAG_SYSTEM_PROMPT, userPrompt, {
      temperature: 0.7,
      maxTokens: 200,
      topP: 0.9,
    });
    console.log(`[RAG] LLM generation completed in ${Date.now() - llmStartTime}ms`);

    const sources = knowledgeBaseItems.map((kb: KnowledgeBase, idx: number) => {
      let similarity = 0;
      
      if (usedVectorSearch && searchResults && searchResults.length > 0) {
        const relevantResult = searchResults.find((r: SearchResult) => r.kbId === kb.id);
        similarity = relevantResult?.score || 0;
      } else {
        similarity = 1 - (idx * 0.1);
      }
      
      return {
        id: kb.id,
        title: kb.title,
        content: kb.content.substring(0, 200) + '...',
        similarity,
      };
    });

    const totalTime = Date.now() - startTime;
    console.log(`[RAG] Generated response successfully in ${totalTime}ms`);
    return { answer, sources, usedRAG: true };

  } catch (error) {
    console.error('[RAG] Error in internal generation:', error);
    
    try {
      const searchResults = await searchKnowledgeBase(query, topK);
      if (searchResults && searchResults.length > 0) {
        const kbIds = Array.from(new Set(searchResults.map((r: SearchResult) => r.kbId)));
        const knowledgeBaseItems: KnowledgeBase[] = [];
        
        for (const id of kbIds) {
          const result = await storage.getKnowledgeBase(id);
          if (result) knowledgeBaseItems.push(result);
        }

        return {
          answer: `LLM 서비스를 사용할 수 없어 검색 결과만 제공합니다.\n\n관련 문서:\n${knowledgeBaseItems.map((kb: KnowledgeBase, idx: number) => `${idx + 1}. ${kb.title}: ${kb.content.substring(0, 150)}...`).join('\n\n')}`,
          sources: knowledgeBaseItems.map((kb: KnowledgeBase) => {
            const relevantResult = searchResults.find((r: SearchResult) => r.kbId === kb.id);
            return {
              id: kb.id,
              title: kb.title,
              content: kb.content.substring(0, 200) + '...',
              similarity: relevantResult?.score || 0,
            };
          }),
          usedRAG: false,
        };
      }
    } catch (fallbackError) {
      console.error('[RAG] Fallback also failed:', fallbackError);
    }

    throw new Error(`RAG 시스템 오류: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function generateRAGResponseStream(
  query: string,
  storage: IStorage,
  onToken: (token: string) => void,
  topK: number = 5
): Promise<RAGResponse> {
  return generateRAGResponse(query, storage, topK);
}
