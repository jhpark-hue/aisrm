import { pipeline, env } from '@xenova/transformers';
import { configureTransformersRuntime, runtimePipelineOptions } from './transformersConfig.js';
import type { ErrorMetadata, SimilarityAnalysisResult } from "@shared/schema";

// Canonical Transformers.js model directory (project-relative locally, /app in Docker).
configureTransformersRuntime();

// 오프라인 모드 설정
if (process.env.TRANSFORMERS_OFFLINE === '1') {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
}

// 모델 인스턴스 캐싱
let classifierInstance: any = null;
let clipInstance: any = null;
let embeddingInstance: any = null;

// 텍스트 분류 모델 초기화 (한국어 지원)
async function getClassifier() {
  if (!classifierInstance) {
    if (process.env.NODE_ENV === 'development') {
      console.log('Loading text classification model...');
    }
    classifierInstance = await pipeline(
      'zero-shot-classification',
      'Xenova/mobilebert-uncased-mnli',
      runtimePipelineOptions()
    );
    if (process.env.NODE_ENV === 'development') {
      console.log('Text classification model loaded successfully');
    }
  }
  return classifierInstance;
}

// 이미지 분석 모델 초기화 (CLIP)
async function getCLIPModel() {
  if (!clipInstance) {
    if (process.env.NODE_ENV === 'development') {
      console.log('Loading CLIP vision model...');
    }
    clipInstance = await pipeline(
      'zero-shot-image-classification',
      'Xenova/clip-vit-base-patch32',
      runtimePipelineOptions()
    );
    if (process.env.NODE_ENV === 'development') {
      console.log('CLIP model loaded successfully');
    }
  }
  return clipInstance;
}

// 임베딩 모델 초기화
async function getEmbeddingModel() {
  if (!embeddingInstance) {
    if (process.env.NODE_ENV === 'development') {
      console.log('Loading embedding model...');
    }
    embeddingInstance = await pipeline(
      'feature-extraction',
      'Xenova/all-MiniLM-L6-v2',
      runtimePipelineOptions()
    );
    if (process.env.NODE_ENV === 'development') {
      console.log('Embedding model loaded successfully');
    }
  }
  return embeddingInstance;
}

// 키워드 추출 함수 (한국어 지원)
function extractKeywords(text: string): string[] {
  const stopWords = ['은', '는', '이', '가', '을', '를', '에', '에서', '로', '으로', '와', '과', '의', '도', '만', '라도', '처럼', '같이', '있다', '없다', '하다'];
  const words = text
    .replace(/[^\w가-힣\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 1 && !stopWords.includes(word))
    .slice(0, 20);
  
  return Array.from(new Set(words));
}

// 제목 자동 생성 (키워드 기반 요약)
export async function generateTitleOffline(content: string): Promise<string> {
  try {
    // 키워드 추출
    const keywords = extractKeywords(content);
    
    // 첫 문장 추출
    const firstSentence = content.split(/[.!?。！？]/)[0].trim();
    
    // 키워드 기반 제목 생성
    if (keywords.length > 0) {
      const topKeywords = keywords.slice(0, 3).join(' ');
      const title = firstSentence.length > 50 
        ? `${topKeywords} 관련 오류` 
        : firstSentence;
      return title.slice(0, 100);
    }
    
    // 폴백: 첫 50자
    return content.slice(0, 50) + (content.length > 50 ? '...' : '');
  } catch (error) {
    console.error('Error generating title offline:', error);
    return content.slice(0, 50) + (content.length > 50 ? '...' : '');
  }
}

// 시스템 분류 (Zero-shot Classification)
export async function classifySystemOffline(content: string): Promise<string> {
  try {
    const classifier = await getClassifier();
    
    const categories = ['역무지원', '통합안전 관리', '시설물 관리'];
    const categoryDescriptions = {
      '역무지원': 'passenger service, ticketing, customer service, station operations',
      '통합안전 관리': 'security, safety inspection, emergency response, CCTV, monitoring, safety facilities',
      '시설물 관리': 'building maintenance, equipment, infrastructure, facility management'
    };
    
    // Zero-shot classification 수행
    const result = await classifier(content, categories, {
      multi_label: false,
      hypothesis_template: "This text is about {}."
    });
    
    // 가장 높은 점수의 카테고리 반환
    const topCategory = result.labels[0];
    
    // 키워드 기반 보정 (한국어 특화)
    const lowerContent = content.toLowerCase();
    if (lowerContent.includes('안전') || lowerContent.includes('보안') || 
        lowerContent.includes('cctv') || lowerContent.includes('감시')) {
      return '통합안전 관리';
    }
    if (lowerContent.includes('승객') || lowerContent.includes('매표') || 
        lowerContent.includes('안내') || lowerContent.includes('고객')) {
      return '역무지원';
    }
    if (lowerContent.includes('건물') || lowerContent.includes('설비') || 
        lowerContent.includes('시설') || lowerContent.includes('유지보수')) {
      return '시설물 관리';
    }
    
    return topCategory;
  } catch (error) {
    console.error('Error classifying system offline:', error);
    // 폴백: 키워드 기반 분류
    return classifyByKeywords(content);
  }
}

// 키워드 기반 분류 (폴백)
function classifyByKeywords(content: string): string {
  const lowerContent = content.toLowerCase();
  
  if (lowerContent.includes('안전') || lowerContent.includes('보안') || 
      lowerContent.includes('cctv') || lowerContent.includes('감시') ||
      lowerContent.includes('화재') || lowerContent.includes('비상')) {
    return '통합안전 관리';
  }
  
  if (lowerContent.includes('승객') || lowerContent.includes('매표') || 
      lowerContent.includes('안내') || lowerContent.includes('고객') ||
      lowerContent.includes('서비스') || lowerContent.includes('발권')) {
    return '역무지원';
  }
  
  return '시설물 관리';
}

// 이미지 분석 (CLIP 기반)
export async function analyzeImageOffline(imageBuffer: Buffer): Promise<any> {
  try {
    const clipModel = await getCLIPModel();
    
    // 이미지를 base64로 변환
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    
    // 분석 카테고리 정의
    const labels = [
      'error message on screen',
      'login screen',
      'payment interface',
      'data table or list',
      'system dashboard',
      'warning dialog',
      'form or input fields',
      'general UI interface'
    ];
    
    const result = await clipModel(base64Image, labels);
    
    // 상위 3개 결과 추출
    const topResults = result.slice(0, 3);
    
    return {
      description: `이미지 분석 완료: ${topResults[0].label}`,
      processType: mapToProcessType(topResults[0].label),
      processStep: '불명확',
      workflowElements: topResults.map((r: any) => r.label),
      features: [`주요 특징: ${topResults[0].label}`, `신뢰도: ${(topResults[0].score * 100).toFixed(1)}%`],
      errorIndicators: topResults.filter((r: any) => r.label.includes('error') || r.label.includes('warning')).map((r: any) => r.label),
      visualElements: [`감지된 UI: ${topResults[0].label}`],
      businessImpact: topResults[0].score > 0.7 ? '높음' : '중간',
      suggestedActions: ['화면 내용 확인', '오류 메시지 분석']
    };
  } catch (error) {
    console.error('Error analyzing image offline:', error);
    return {
      description: '오프라인 모드: 이미지 저장 완료 (상세 분석 불가)',
      processType: '일반UI',
      processStep: '불명확',
      workflowElements: [],
      features: [],
      errorIndicators: [],
      visualElements: [],
      businessImpact: '분석 불가',
      suggestedActions: ['온라인 모드에서 재분석 권장']
    };
  }
}

// CLIP 레이블을 프로세스 타입으로 매핑
function mapToProcessType(label: string): string {
  if (label.includes('login')) return '로그인';
  if (label.includes('payment')) return '결제';
  if (label.includes('table') || label.includes('list')) return '조회';
  if (label.includes('dashboard')) return '시스템관리';
  if (label.includes('form') || label.includes('input')) return '입력';
  return '일반UI';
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

// 텍스트 임베딩 생성
export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const embedder = await getEmbeddingModel();
    const result = await embedder(text, { pooling: 'mean', normalize: true });
    return Array.from(result.data);
  } catch (error) {
    console.error('Error generating embedding:', error);
    // 폴백: 간단한 벡터 생성
    return simpleTextEmbedding(text);
  }
}

// 간단한 텍스트 임베딩 (폴백)
function simpleTextEmbedding(text: string): number[] {
  const words = extractKeywords(text);
  const embedding = new Array(384).fill(0); // MiniLM 차원 맞춤
  
  words.forEach((word, idx) => {
    const hash = simpleHash(word) % 384;
    embedding[hash] = Math.min(embedding[hash] + 0.1, 1.0);
  });
  
  return embedding;
}

// 간단한 해시 함수
function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

// BM25 점수 계산
export function calculateBM25Score(queryTerms: string[], docTerms: string[], corpusSize: number = 100): number {
  const k1 = 1.2;
  const b = 0.75;
  const avgDocLength = 50;
  
  const docLength = docTerms.length;
  let score = 0;
  
  for (const term of queryTerms) {
    const termFreq = docTerms.filter(t => t === term).length;
    if (termFreq === 0) continue;
    
    const idf = Math.log((corpusSize - termFreq + 0.5) / (termFreq + 0.5) + 1);
    const numerator = termFreq * (k1 + 1);
    const denominator = termFreq + k1 * (1 - b + b * (docLength / avgDocLength));
    
    score += idf * (numerator / denominator);
  }
  
  return score;
}

// 유사도 분석
export async function analyzeSimilarityOffline(
  targetContent: string,
  allErrorsData: any[],
  analysisType: 'content' | 'image' | 'processing' | 'combined' = 'combined'
): Promise<SimilarityAnalysisResult> {
  const startTime = Date.now();
  const results: any[] = [];
  
  // 타겟 임베딩 생성
  const targetEmbedding = await generateEmbedding(targetContent);
  const targetKeywords = extractKeywords(targetContent);
  
  for (const errorData of allErrorsData) {
    try {
      const errorEmbedding = await generateEmbedding(errorData.content);
      const errorKeywords = extractKeywords(errorData.content);
      
      // 코사인 유사도
      const cosineSimilarity = calculateCosineSimilarity(targetEmbedding, errorEmbedding);
      
      // BM25 점수
      const bm25Score = calculateBM25Score(targetKeywords, errorKeywords, allErrorsData.length);
      
      // 통합 점수 (코사인 60% + BM25 40%)
      const combinedScore = (cosineSimilarity * 0.6) + (Math.min(bm25Score / 10, 1) * 0.4);
      
      if (combinedScore > 0.3) {
        results.push({
          errorId: errorData.id,
          title: errorData.title,
          content: errorData.content.slice(0, 200),
          cosineSimilarity,
          bm25Score,
          combinedScore,
          metadata: errorData.metadata
        });
      }
    } catch (error) {
      console.error(`Error processing similarity for error ${errorData.id}:`, error);
    }
  }
  
  // 통합 점수로 정렬
  results.sort((a, b) => b.combinedScore - a.combinedScore);
  
  return {
    targetErrorId: 0,
    similarErrors: results.slice(0, 10),
    analysisType,
    totalAnalyzed: allErrorsData.length,
    executionTime: Date.now() - startTime
  };
}
