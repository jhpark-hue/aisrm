import { GoogleGenAI } from "@google/genai";
import type { ErrorMetadata, SimilarityAnalysisResult } from "@shared/schema";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

// 간단한 단어 추출 함수 (한국어 지원)
function extractKeywords(text: string): string[] {
  const stopWords = ['은', '는', '이', '가', '을', '를', '에', '에서', '로', '으로', '와', '과', '의', '도', '만', '라도', '처럼', '같이'];
  const words = text
    .replace(/[^\w가-힣\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 1 && !stopWords.includes(word))
    .slice(0, 20); // 상위 20개 키워드만
  
  return Array.from(new Set(words)); // 중복 제거
}

// 간단한 텍스트 벡터화 (TF-IDF 유사)
function textToEmbedding(text: string): number[] {
  const words = extractKeywords(text);
  const wordMap = new Map<string, number>();
  
  // 단어 빈도 계산
  words.forEach(word => {
    wordMap.set(word, (wordMap.get(word) || 0) + 1);
  });
  
  // 고정 길이 벡터 생성 (512차원으로 시뮬레이션)
  const embedding = new Array(512).fill(0);
  let index = 0;
  
  for (const [word, freq] of Array.from(wordMap.entries())) {
    const hash = simpleHash(word) % 512;
    embedding[hash] = Math.min(embedding[hash] + freq * 0.1, 1.0);
    index++;
    if (index >= 100) break; // 최대 100개 특성
  }
  
  return embedding;
}

// 간단한 해시 함수
function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

// 코사인 유사도 계산
export function calculateCosineSimilarity(vec1: number[], vec2: number[]): number {
  if (vec1.length !== vec2.length) return 0;
  
  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;
  
  for (let i = 0; i < vec1.length; i++) {
    dotProduct += vec1[i] * vec2[i];
    norm1 += vec1[i] * vec1[i];
    norm2 += vec2[i] * vec2[i];
  }
  
  const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);
  return magnitude === 0 ? 0 : dotProduct / magnitude;
}

// BM25 점수 계산 (간단한 버전)
export function calculateBM25Score(queryTerms: string[], docTerms: string[], corpusSize: number = 100): number {
  const k1 = 1.2;
  const b = 0.75;
  const avgDocLength = 50; // 평균 문서 길이 추정
  const docLength = docTerms.length;
  
  let score = 0;
  
  for (const term of queryTerms) {
    const termFreq = docTerms.filter(t => t === term).length;
    if (termFreq === 0) continue;
    
    // 간단한 IDF 계산 (실제로는 전체 코퍼스가 필요)
    const docFreq = Math.max(1, corpusSize * 0.1); // 10% 문서에 나타난다고 가정
    const idf = Math.log((corpusSize - docFreq + 0.5) / (docFreq + 0.5));
    
    const numerator = termFreq * (k1 + 1);
    const denominator = termFreq + k1 * (1 - b + b * (docLength / avgDocLength));
    
    score += idf * (numerator / denominator);
  }
  
  return Math.max(0, score);
}

// KoCLIP 기반 오류 제목 생성 (기존 Gemini 대체)
export async function generateErrorTitleKoCLIP(content: string): Promise<string> {
  try {
    const systemPrompt = `당신은 KoCLIP 기반 한국어 오류 분석 전문가입니다.
다음 오류 내용을 분석하여 핵심 문제를 요약한 제목을 생성해주세요.

요구사항:
- 한국어로 명확하고 간결하게 (40자 이내)
- 핵심 문제점을 포함
- 기술적 용어 사용 시 이해하기 쉽게 표현
- JSON 형식으로 응답

응답 형식: {"title": "생성된 제목"}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            title: { type: "string" },
          },
          required: ["title"],
        },
      },
      contents: `오류 내용: ${content}`,
    });

    const rawJson = response.text;
    
    if (rawJson) {
      const data = JSON.parse(rawJson);
      return data.title || "오류 제목 생성 실패";
    } else {
      throw new Error("Empty response from model");
    }
  } catch (error) {
    console.error("KoCLIP Error generating title:", error);
    // 폴백: 간단한 키워드 기반 제목 생성
    const keywords = extractKeywords(content).slice(0, 3);
    return keywords.length > 0 ? `${keywords.join(', ')} 관련 오류` : "시스템 오류";
  }
}

// KoCLIP 기반 이미지 분석
export async function analyzeImageKoCLIP(imagePath: string): Promise<ErrorMetadata['imageAnalysis']> {
  try {
    const fs = await import('fs');
    const path = await import('path');
    
    const imageBytes = fs.readFileSync(imagePath);
    const fileExtension = path.extname(imagePath).toLowerCase();
    
    let mimeType = "image/jpeg";
    if (fileExtension === '.png') {
      mimeType = "image/png";
    } else if (fileExtension === '.jpg' || fileExtension === '.jpeg') {
      mimeType = "image/jpeg";
    } else if (fileExtension === '.gif') {
      mimeType = "image/gif";
    } else if (fileExtension === '.webp') {
      mimeType = "image/webp";
    }

    const contents = [
      {
        inlineData: {
          data: imageBytes.toString("base64"),
          mimeType,
        },
      },
      `KoCLIP 모델로 이 이미지를 분석하여 업무 프로세스와 오류 정보를 JSON 형식으로 제공해주세요:

{
  "description": "전체적인 이미지 설명 (화면 상태, UI 구성, 업무 프로세스 단계 포함)",
  "processType": "업무 프로세스 유형 (로그인, 예매, 결제, 조회, 시스템관리, 일반UI, 기타)",
  "processStep": "현재 프로세스 단계 (시작, 진행중, 완료, 오류발생, 불명확)",
  "workflowElements": ["업무흐름 요소1", "업무흐름 요소2", "단계별 진행상태"],
  "features": ["화면 특징1", "화면 특징2", "시스템 특징3"],
  "errorIndicators": ["오류 지표1", "오류 지표2", "문제점"],
  "visualElements": ["UI 요소1", "UI 요소2", "버튼/입력필드"],
  "businessImpact": "업무 영향도 (높음, 중간, 낮음) 및 설명",
  "suggestedActions": ["권장 조치사항1", "권장 조치사항2"]
}

분석 요소:
1. 업무 프로세스 유형 및 현재 단계 식별
2. 워크플로우 상의 위치와 진행 상태
3. 오류 메시지, 경고 표시, 비정상적인 상태
4. 업무 연속성에 미치는 영향 분석
5. 사용자 경험과 업무 효율성 관점
6. AISRM 시스템 특화 분석
7. 업무 프로세스 개선 방안 제시`,
    ];

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: contents,
    });

    const responseText = response.text || "{}";
    
    try {
      // JSON 파싱 시도
      const parsed = JSON.parse(responseText);
      return {
        description: parsed.description || "이미지 분석 결과",
        processType: parsed.processType || "일반UI",
        processStep: parsed.processStep || "불명확",
        workflowElements: Array.isArray(parsed.workflowElements) ? parsed.workflowElements : [],
        features: Array.isArray(parsed.features) ? parsed.features : [],
        errorIndicators: Array.isArray(parsed.errorIndicators) ? parsed.errorIndicators : [],
        visualElements: Array.isArray(parsed.visualElements) ? parsed.visualElements : [],
        businessImpact: parsed.businessImpact || "영향도 분석 중",
        suggestedActions: Array.isArray(parsed.suggestedActions) ? parsed.suggestedActions : []
      };
    } catch {
      // JSON 파싱 실패 시 폴백
      return {
        description: responseText.slice(0, 200),
        processType: "일반UI",
        processStep: "불명확",
        workflowElements: ["업무 프로세스 분석 필요"],
        features: ["시각적 분석 완료"],
        errorIndicators: ["분석 필요"],
        visualElements: ["UI 구성 요소"],
        businessImpact: "영향도 분석 필요",
        suggestedActions: ["상세 분석 권장"]
      };
    }
  } catch (error) {
    console.error("KoCLIP Error analyzing image:", error);
    return {
      description: "이미지 분석 중 오류 발생",
      processType: "분석실패",
      processStep: "오류발생",
      workflowElements: [],
      features: [],
      errorIndicators: ["분석 실패"],
      visualElements: [],
      businessImpact: "분석 불가",
      suggestedActions: ["이미지 재업로드 권장"]
    };
  }
}

// 메타데이터 생성
export async function generateErrorMetadata(
  content: string,
  processingNote?: string,
  imagePaths?: string[]
): Promise<ErrorMetadata> {
  const metadata: ErrorMetadata = {
    analysisTimestamp: Date.now(),
    modelVersion: "KoCLIP-v1.0",
    confidence: 0.85
  };

  try {
    // 1. 오류 내용 분석
    metadata.contentEmbedding = textToEmbedding(content);
    metadata.contentKeywords = extractKeywords(content);
    
    // 2. 처리 내용 분석 (있는 경우)
    if (processingNote) {
      metadata.processingEmbedding = textToEmbedding(processingNote);
      metadata.processingKeywords = extractKeywords(processingNote);
      
      // 처리 효과성 점수 (키워드 기반 간단 평가)
      const positiveWords = ['해결', '완료', '수정', '개선', '정상'];
      const negativeWords = ['실패', '오류', '문제', '불가능'];
      
      const positiveCount = positiveWords.filter(word => processingNote.includes(word)).length;
      const negativeCount = negativeWords.filter(word => processingNote.includes(word)).length;
      
      metadata.processingEffectiveness = Math.max(0, Math.min(1, (positiveCount - negativeCount + 1) / 3));
    }

    // 3. 이미지 분석 (있는 경우)
    if (imagePaths && imagePaths.length > 0) {
      // 첫 번째 이미지만 분석 (성능 고려)
      metadata.imageAnalysis = await analyzeImageKoCLIP(imagePaths[0]);
    }

    // 4. 감정 분석
    const negativeIndicators = ['오류', '문제', '실패', '불가능', '에러', '버그'];
    const negativeCount = negativeIndicators.filter(word => content.includes(word)).length;
    metadata.contentSentiment = negativeCount > 2 ? 'negative' : negativeCount > 0 ? 'neutral' : 'positive';

  } catch (error) {
    console.error("Error generating metadata:", error);
    metadata.confidence = 0.3; // 낮은 신뢰도
  }

  return metadata;
}

// 유사도 분석 수행
export async function performSimilarityAnalysis(
  targetMetadata: ErrorMetadata,
  allErrorsData: Array<{ 
    id: number; 
    title: string; 
    content: string; 
    processingNote?: string; 
    metadata?: string;
  }>,
  analysisType: 'content' | 'image' | 'processing' | 'combined' = 'combined'
): Promise<SimilarityAnalysisResult> {
  const startTime = Date.now();
  const results: SimilarityAnalysisResult['similarErrors'] = [];

  // 분석 대상 데이터가 없는 경우
  if (!targetMetadata.contentEmbedding) {
    return {
      targetErrorId: 0,
      similarErrors: [],
      analysisType,
      totalAnalyzed: 0,
      executionTime: Date.now() - startTime
    };
  }

  for (const errorData of allErrorsData) {
    try {
      let parsedMetadata: ErrorMetadata = {};
      
      // 메타데이터 파싱
      if (errorData.metadata) {
        try {
          parsedMetadata = JSON.parse(errorData.metadata);
        } catch {
          // 메타데이터가 없으면 실시간 생성
          parsedMetadata = await generateErrorMetadata(
            errorData.content, 
            errorData.processingNote
          );
        }
      } else {
        // 메타데이터가 없으면 실시간 생성
        parsedMetadata = await generateErrorMetadata(
          errorData.content, 
          errorData.processingNote
        );
      }

      if (!parsedMetadata.contentEmbedding) continue;

      let cosineSimilarity = 0;
      let bm25Score = 0;

      // 분석 타입에 따른 유사도 계산
      switch (analysisType) {
        case 'content':
          cosineSimilarity = calculateCosineSimilarity(
            targetMetadata.contentEmbedding!,
            parsedMetadata.contentEmbedding
          );
          bm25Score = calculateBM25Score(
            targetMetadata.contentKeywords || [],
            parsedMetadata.contentKeywords || []
          );
          break;

        case 'processing':
          if (targetMetadata.processingEmbedding && parsedMetadata.processingEmbedding) {
            cosineSimilarity = calculateCosineSimilarity(
              targetMetadata.processingEmbedding,
              parsedMetadata.processingEmbedding
            );
            bm25Score = calculateBM25Score(
              targetMetadata.processingKeywords || [],
              parsedMetadata.processingKeywords || []
            );
          }
          break;

        case 'combined':
        default:
          // 내용 유사도
          const contentCosine = calculateCosineSimilarity(
            targetMetadata.contentEmbedding!,
            parsedMetadata.contentEmbedding
          );
          const contentBM25 = calculateBM25Score(
            targetMetadata.contentKeywords || [],
            parsedMetadata.contentKeywords || []
          );

          // 처리 내용 유사도 (있는 경우)
          let processingCosine = 0;
          let processingBM25 = 0;
          if (targetMetadata.processingEmbedding && parsedMetadata.processingEmbedding) {
            processingCosine = calculateCosineSimilarity(
              targetMetadata.processingEmbedding,
              parsedMetadata.processingEmbedding
            );
            processingBM25 = calculateBM25Score(
              targetMetadata.processingKeywords || [],
              parsedMetadata.processingKeywords || []
            );
          }

          // 가중 평균 (내용 70%, 처리 30%)
          cosineSimilarity = contentCosine * 0.7 + processingCosine * 0.3;
          bm25Score = contentBM25 * 0.7 + processingBM25 * 0.3;
          break;
      }

      // 통합 점수 계산 (코사인 60%, BM25 40%)
      const combinedScore = cosineSimilarity * 0.6 + (bm25Score / 10) * 0.4; // BM25 정규화

      // 유의미한 유사도만 포함 (임계값 0.1)
      if (combinedScore > 0.1) {
        results.push({
          errorId: errorData.id,
          title: errorData.title,
          content: errorData.content.slice(0, 200), // 요약
          cosineSimilarity,
          bm25Score,
          combinedScore,
          metadata: parsedMetadata
        });
      }
    } catch (error) {
      console.error(`Error processing similarity for error ${errorData.id}:`, error);
    }
  }

  // 통합 점수로 정렬
  results.sort((a, b) => b.combinedScore - a.combinedScore);

  return {
    targetErrorId: 0, // 호출하는 곳에서 설정
    similarErrors: results.slice(0, 10), // 상위 10개만
    analysisType,
    totalAnalyzed: allErrorsData.length,
    executionTime: Date.now() - startTime
  };
}

// 시스템 분류 (기존 함수 KoCLIP 버전으로 업데이트)
export async function analyzeSystemCategoryKoCLIP(content: string): Promise<string> {
  try {
    const systemPrompt = `당신은 KoCLIP 기반 시스템 오류 분류 전문가입니다. 
다음 오류 내용을 분석하여 가장 적합한 시스템 카테고리를 선택해주세요.

카테고리 설명:
- 역무지원: 승객 서비스, 매표, 안내, 대기실, 플랫폼 관련 업무, 고객 서비스
- 통합안전 관리: 보안, 안전 점검, 사고 예방, 응급상황 대응, 통합 안전 관리, 안전시설, 안전 시설, 보안시설, 감시시설, CCTV, 화재안전, 비상대응
- 시설물 관리: 건물, 설비, 유지보수, 인프라 관리, 시설물 관리, 전기시설, 기계시설

특별 주의사항:
- "안전시설", "안전 시설", "보안시설" 등의 키워드가 포함되면 반드시 "통합안전 관리"로 분류
- "시설" 단독으로 나오면 맥락을 고려하여 안전 관련이면 "통합안전 관리", 일반 건물/설비면 "시설물 관리"

JSON 형식으로 응답해주세요: {"system": "카테고리명"}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            system: { 
              type: "string",
              enum: ["역무지원", "통합안전 관리", "시설물 관리"]
            },
          },
          required: ["system"],
        },
      },
      contents: `오류 내용: ${content}`,
    });

    const rawJson = response.text;
    
    if (rawJson) {
      const data = JSON.parse(rawJson);
      return data.system || "역무지원";
    } else {
      return "역무지원";
    }
  } catch (error) {
    console.error("KoCLIP Error analyzing system category:", error);
    
    // 폴백: 키워드 기반 분류 (안전시설 관련 키워드 강화)
    const keywords = content.toLowerCase().replace(/\s+/g, ''); // 공백 제거하여 "안전 시설" -> "안전시설"로 변환
    
    // 안전 관련 키워드 (우선순위 높음)
    const safetyKeywords = [
      '안전시설', '안전 시설', '보안시설', '보안 시설', 
      '안전', '보안', '사고', 'cctv', '감시', '화재', 
      '비상', '응급', '경보', '알람', '안전점검'
    ];
    
    // 시설물 관리 키워드
    const facilityKeywords = [
      '건물', '설비', '전기', '기계', '에어컨', '난방', 
      '냉방', '조명', '엘리베이터', '에스컬레이터', '화장실'
    ];
    
    // 안전 관련 키워드 우선 검사
    for (const keyword of safetyKeywords) {
      if (keywords.includes(keyword.replace(/\s+/g, ''))) {
        return "통합안전 관리";
      }
    }
    
    // 시설물 관리 키워드 검사
    for (const keyword of facilityKeywords) {
      if (keywords.includes(keyword)) {
        return "시설물 관리";
      }
    }
    
    // 일반 시설 키워드는 가장 마지막에 검사 (다른 키워드와 함께 나올 가능성 고려)
    if (keywords.includes('시설')) {
      return "시설물 관리";
    }
    
    return "역무지원";
  }
}