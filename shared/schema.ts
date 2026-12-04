import { sql } from 'drizzle-orm';
import {
  index,
  text,
  pgTable,
  serial,
  integer,
  bigint,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table - mandatory for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: text("sid").primaryKey(),
    sess: text("sess").notNull(), // JSON 문자열로 저장
    expire: timestamp("expire").notNull(), // timestamp with time zone
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table - supports both Replit Auth and offline auth
export const users = pgTable("users", {
  id: text("id").primaryKey(), // UUID 문자열로 저장
  email: text("email").unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  profileImageUrl: text("profile_image_url"),
  username: text("username").unique(), // 오프라인 인증용
  password: text("password"), // 오프라인 인증용 (해시된 비밀번호)
  role: text("role").notNull().default("user"), // 'admin' (슈퍼 계정) | 'manager' (관리자) | 'user' (일반 사용자)
  system: text("system"), // 시스템 구분 (일반 사용자만 해당): '역무지원' | '통합안전 관리' | '시설물 관리'
  createdAt: integer("created_at"), // Unix timestamp
  updatedAt: integer("updated_at"), // Unix timestamp
});

// Error reports table
export const errors = pgTable("errors", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  priority: text("priority").notNull().default("보통"),
  system: text("system").notNull(),
  status: text("status").notNull().default("신청"),
  browser: text("browser"),
  os: text("os"),
  platform: text("platform"),
  screenResolution: text("screen_resolution"),
  attachments: text("attachments"), // JSON 배열 문자열로 저장
  originalNames: text("original_names"), // 원본 파일명들 JSON 배열로 저장
  imageMetadata: text("image_metadata"), // 이미지별 OCR 텍스트 및 임베딩 정보 (JSON 배열)
  processingNote: text("processing_note"), // 처리 내용
  processingImages: text("processing_images"), // 처리 시 첨부한 이미지들 JSON 배열로 저장
  processingImageNames: text("processing_image_names"), // 처리 이미지 원본 파일명들 JSON 배열로 저장
  processingImageMetadata: text("processing_image_metadata"), // 처리 이미지별 OCR 텍스트 및 임베딩 정보 (JSON 배열)
  metadata: text("metadata"), // KoCLIP 분석을 위한 metadata (JSON 문자열)
  defectType: text("defect_type"), // 결함 유형
  defectGrade: text("defect_grade"), // 결함 등급
  assignedTo: text("assigned_to"), // 처리 담당자
  expectedCompletionDate: integer("expected_completion_date"), // 처리 완료예정일 (Unix timestamp)
  // SLA 관련 필드
  firstResponseAt: integer("first_response_at"), // 첫 응답 시간 (Unix timestamp)
  slaResponseStatus: text("sla_response_status").default("pending"), // pending, met, breached, paused
  slaResolutionStatus: text("sla_resolution_status").default("pending"), // pending, met, breached, paused
  slaResponseDue: integer("sla_response_due"), // 응답 목표 시간 (Unix timestamp)
  slaResolutionDue: integer("sla_resolution_due"), // 해결 목표 시간 (Unix timestamp)
  slaPausedAt: integer("sla_paused_at"), // SLA 일시정지 시간 (Unix timestamp)
  slaPauseReason: text("sla_pause_reason"), // 일시정지 사유
  slaTotalPausedTime: integer("sla_total_paused_time").default(0), // 총 일시정지 시간 (초)
  reporterId: text("reporter_id").notNull(),
  reporterName: text("reporter_name"), // 신고자명
  employeeId: text("employee_id"), // 사번
  createdAt: integer("created_at"), // Unix timestamp
  updatedAt: integer("updated_at"), // Unix timestamp
}, (table) => [
  // 단일 인덱스
  index("idx_errors_status").on(table.status),
  index("idx_errors_system").on(table.system),
  index("idx_errors_created_at").on(table.createdAt),
  index("idx_errors_reporter_id").on(table.reporterId),
  index("idx_errors_assigned_to").on(table.assignedTo),
  // SLA 관련 인덱스
  index("idx_errors_sla_response_status").on(table.slaResponseStatus),
  index("idx_errors_sla_resolution_status").on(table.slaResolutionStatus),
  index("idx_errors_sla_response_due").on(table.slaResponseDue),
  index("idx_errors_sla_resolution_due").on(table.slaResolutionDue),
  // 복합 인덱스 - 대시보드 쿼리 최적화
  index("idx_errors_status_created_at").on(table.status, table.createdAt),
  index("idx_errors_system_created_at").on(table.system, table.createdAt),
  index("idx_errors_reporter_status").on(table.reporterId, table.status),
  // SLA 복합 인덱스 - SLA 대시보드 쿼리 최적화
  index("idx_errors_priority_sla_response").on(table.priority, table.slaResponseStatus),
  index("idx_errors_priority_sla_resolution").on(table.priority, table.slaResolutionStatus),
]);

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertErrorSchema = createInsertSchema(errors).omit({
  id: true,
});

export const updateErrorSchema = insertErrorSchema.partial();

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertError = z.infer<typeof insertErrorSchema>;
export type UpdateError = z.infer<typeof updateErrorSchema>;
export type Error = typeof errors.$inferSelect;

// 분석 결과 테이블
export const analysisResults = pgTable("analysis_results", {
  id: serial("id").primaryKey(),
  analysisType: text("analysis_type").notNull(), // trend, prediction, pattern
  period: text("period").notNull(), // daily, weekly, monthly
  data: text("data").notNull(), // JSON 문자열로 저장된 분석 결과 데이터
  metadata: text("metadata"), // JSON 문자열로 저장된 분석 메타데이터
  createdAt: integer("created_at"), // Unix timestamp
});

export const insertAnalysisResultSchema = createInsertSchema(analysisResults);
export type InsertAnalysisResult = z.infer<typeof insertAnalysisResultSchema>;
export type AnalysisResult = typeof analysisResults.$inferSelect;

// 이미지 메타데이터 구조 정의 (OCR + 임베딩)
export interface ImageMetadata {
  filename: string; // 파일명
  originalName: string; // 원본 파일명
  ocrText?: string; // OCR 추출된 텍스트
  embedding?: number[]; // CLIP 이미지 임베딩 (512차원)
  ocrConfidence?: number; // OCR 신뢰도 (0-100)
  processedAt?: number; // 처리 시간 (Unix timestamp)
}

// KoCLIP Metadata 구조 정의
export interface ErrorMetadata {
  // 이미지 분석 정보 (업무 프로세스 특화)
  imageAnalysis?: {
    description: string;
    processType?: string; // 업무 프로세스 유형
    processStep?: string; // 현재 프로세스 단계
    workflowElements?: string[]; // 업무흐름 요소
    features: string[];
    errorIndicators: string[];
    visualElements: string[];
    businessImpact?: string; // 업무 영향도
    suggestedActions?: string[]; // 권장 조치사항
  };
  
  // 오류 내용 벡터화
  contentEmbedding?: number[];
  contentKeywords?: string[];
  contentSentiment?: 'positive' | 'negative' | 'neutral';
  
  // 처리 내용 벡터화  
  processingEmbedding?: number[];
  processingKeywords?: string[];
  processingEffectiveness?: number; // 0-1 점수
  
  // 유사도 계산 결과
  similarityScore?: number;
  relatedErrors?: Array<{
    errorId: number;
    cosineSimilarity: number;
    bm25Score: number;
    combinedScore: number;
  }>;
  
  // KoCLIP 분석 메타정보
  analysisTimestamp?: number;
  modelVersion?: string;
  confidence?: number;
}

// 유사도 분석 결과
export interface SimilarityAnalysisResult {
  targetErrorId: number;
  similarErrors: Array<{
    errorId: number;
    title: string;
    content: string;
    cosineSimilarity: number;
    bm25Score: number;
    combinedScore: number;
    metadata?: ErrorMetadata;
  }>;
  analysisType: 'content' | 'image' | 'processing' | 'combined';
  totalAnalyzed: number;
  executionTime: number;
}

// Comments table - 부서별 댓글 시스템
export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  errorId: integer("error_id").notNull(),
  userId: text("user_id").notNull(),
  username: text("username").notNull(),
  userRole: text("user_role").notNull(),
  department: text("department"), // 부서명 (시스템명)
  content: text("content").notNull(),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_comments_error_id").on(table.errorId),
  index("idx_comments_department").on(table.department),
  index("idx_comments_created_at").on(table.createdAt),
]);

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
});

export type InsertComment = z.infer<typeof insertCommentSchema>;
export type Comment = typeof comments.$inferSelect;

// Knowledge Base table - 전체 지식베이스/FAQ
export const knowledgeBase = pgTable("knowledge_base", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull(), // FAQ, 해결방법, 가이드 등
  department: text("department"), // 부서명 (시스템명): '역무지원' | '통합안전 관리' | '시설물 관리' | null (전체 공개)
  tags: text("tags"), // JSON 배열로 저장
  relatedErrorIds: text("related_error_ids"), // JSON 배열로 저장
  attachments: text("attachments"), // 첨부 파일 경로 (JSON 배열)
  originalNames: text("original_names"), // 원본 파일명 (JSON 배열)
  parsedContent: text("parsed_content"), // 파싱된 전체 텍스트
  chunkCount: integer("chunk_count").default(0), // 벡터화된 청크 수
  isVectorized: integer("is_vectorized").default(0), // 0: 미완료, 1: 완료
  createdBy: text("created_by").notNull(),
  createdByUsername: text("created_by_username").notNull(),
  views: integer("views").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  // 단일 인덱스
  index("idx_knowledge_base_category").on(table.category),
  index("idx_knowledge_base_created_at").on(table.createdAt),
  index("idx_knowledge_base_is_vectorized").on(table.isVectorized),
  index("idx_knowledge_base_department").on(table.department),
  // 복합 인덱스 - 벡터화 작업 및 조회 최적화
  index("idx_knowledge_base_category_vectorized").on(table.category, table.isVectorized),
]);

export const insertKnowledgeBaseSchema = createInsertSchema(knowledgeBase).omit({
  id: true,
});

export const updateKnowledgeBaseSchema = insertKnowledgeBaseSchema.partial();

export type InsertKnowledgeBase = z.infer<typeof insertKnowledgeBaseSchema>;
export type UpdateKnowledgeBase = z.infer<typeof updateKnowledgeBaseSchema>;
export type KnowledgeBase = typeof knowledgeBase.$inferSelect;

// Audit Logs table - 전체 감사 로그
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  username: text("username").notNull(),
  action: text("action").notNull(), // CREATE, UPDATE, DELETE, LOGIN, LOGOUT 등
  resourceType: text("resource_type").notNull(), // error, user, comment, knowledge_base 등
  resourceId: text("resource_id"), // 리소스 ID (문자열로 저장)
  changes: text("changes"), // JSON 문자열로 저장 (변경 전/후)
  ipAddress: text("ip_address"),
  timestamp: integer("timestamp").notNull(),
}, (table) => [
  // 단일 인덱스
  index("idx_audit_logs_resource_type").on(table.resourceType),
  index("idx_audit_logs_action").on(table.action),
  index("idx_audit_logs_user_id").on(table.userId),
  index("idx_audit_logs_timestamp").on(table.timestamp),
  // 복합 인덱스 - 감사 로그 조회 최적화
  index("idx_audit_logs_resource_timestamp").on(table.resourceId, table.timestamp),
]);

export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
});

export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;

// Reports table - 보고서 템플릿 및 생성 이력
export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  type: text("type").notNull(), // weekly, monthly, quarterly, custom
  parameters: text("parameters"), // JSON 문자열로 저장된 날짜 범위 등
  department: text("department"), // 부서명 (시스템명)
  status: text("status").notNull().default("대기중"), // 대기중, 승인됨, 거부됨
  generatedBy: text("generated_by").notNull(),
  username: text("username").notNull(),
  approvedBy: text("approved_by"),
  approvedByUsername: text("approved_by_username"),
  approvalDate: integer("approval_date"),
  rejectionReason: text("rejection_reason"),
  timestamp: integer("timestamp").notNull(),
  fileUrl: text("file_url"),
}, (table) => [
  index("idx_reports_type").on(table.type),
  index("idx_reports_department").on(table.department),
  index("idx_reports_status").on(table.status),
  index("idx_reports_timestamp").on(table.timestamp),
]);

export const insertReportSchema = createInsertSchema(reports).omit({
  id: true,
});

export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reports.$inferSelect;

// Change Management table - 변경 관리
export const changeRequests = pgTable("change_requests", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  changeType: text("change_type").notNull(), // 긴급, 표준, 일반
  department: text("department"), // 부서명 (시스템명)
  status: text("status").notNull().default("대기중"), // 대기중, 검토중, 승인됨, 거부됨, 구현중, 완료됨, 철회됨
  priority: text("priority").notNull().default("보통"), // 높음, 보통, 낮음
  riskLevel: text("risk_level").notNull().default("중간"), // 높음, 중간, 낮음
  changeImpact: text("change_impact").notNull().default("보통"), // 높음, 보통, 낮음
  affectedSystems: text("affected_systems"), // JSON 배열 - 영향받는 시스템들
  requestedBy: text("requested_by").notNull(),
  requestedByUsername: text("requested_by_username").notNull(),
  approvedBy: text("approved_by"),
  approvedByUsername: text("approved_by_username"),
  approvalDate: integer("approval_date"),
  scheduledDate: integer("scheduled_date"), // 예정일
  implementationDate: integer("implementation_date"), // 구현일
  completionDate: integer("completion_date"), // 완료일
  impactAnalysis: text("impact_analysis"), // 영향도 분석
  rollbackPlan: text("rollback_plan"), // 롤백 계획
  testPlan: text("test_plan"), // 테스트 계획
  backoutPlan: text("backout_plan"), // 백아웃 계획
  relatedErrorIds: text("related_error_ids"), // JSON 배열
  relatedAssetIds: text("related_asset_ids"), // JSON 배열
  cabMembers: text("cab_members"), // JSON 배열 - CAB 멤버들
  implementer: text("implementer"), // 구현 담당자 ID
  implementerUsername: text("implementer_username"), // 구현 담당자 이름
  rejectionReason: text("rejection_reason"), // 거부 사유
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_change_requests_status").on(table.status),
  index("idx_change_requests_department").on(table.department),
  index("idx_change_requests_change_type").on(table.changeType),
  index("idx_change_requests_risk_level").on(table.riskLevel),
  index("idx_change_requests_requested_by").on(table.requestedBy),
  index("idx_change_requests_created_at").on(table.createdAt),
]);

// Change Approvals table - 변경 승인 히스토리
export const changeApprovals = pgTable("change_approvals", {
  id: serial("id").primaryKey(),
  changeRequestId: integer("change_request_id").notNull(),
  approverId: text("approver_id").notNull(),
  approverUsername: text("approver_username").notNull(),
  approvalStatus: text("approval_status").notNull(), // 승인됨, 거부됨, 보류됨
  comments: text("comments"),
  approvedAt: integer("approved_at").notNull(),
}, (table) => [
  index("idx_change_approvals_change_request_id").on(table.changeRequestId),
  index("idx_change_approvals_approver_id").on(table.approverId),
]);

export const insertChangeRequestSchema = createInsertSchema(changeRequests).omit({
  id: true,
});

export const updateChangeRequestSchema = insertChangeRequestSchema.partial();

export type InsertChangeRequest = z.infer<typeof insertChangeRequestSchema>;
export type UpdateChangeRequest = z.infer<typeof updateChangeRequestSchema>;
export type ChangeRequest = typeof changeRequests.$inferSelect;

export const insertChangeApprovalSchema = createInsertSchema(changeApprovals).omit({
  id: true,
});

export type InsertChangeApproval = z.infer<typeof insertChangeApprovalSchema>;
export type ChangeApproval = typeof changeApprovals.$inferSelect;

// Asset Management table - 자산 관리
export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // 서버, 네트워크 장비, 소프트웨어, 기타
  category: text("category"), // 카테고리 세분화
  status: text("status").notNull().default("운영중"), // 운영중, 유지보수, 중단, 폐기
  location: text("location"), // 위치
  serialNumber: text("serial_number"), // 일련번호
  manufacturer: text("manufacturer"), // 제조사
  model: text("model"), // 모델명
  purchaseDate: integer("purchase_date"), // 구매일
  warrantyExpiry: integer("warranty_expiry"), // 보증 만료일
  assignedTo: text("assigned_to"), // 담당자 ID
  assignedToUsername: text("assigned_to_username"), // 담당자 이름
  specifications: text("specifications"), // 사양 (JSON)
  notes: text("notes"), // 비고
  relatedErrorIds: text("related_error_ids"), // 관련 오류 이력 (JSON 배열)
  createdBy: text("created_by").notNull(),
  createdByUsername: text("created_by_username").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_assets_type").on(table.type),
  index("idx_assets_status").on(table.status),
  index("idx_assets_serial_number").on(table.serialNumber),
  index("idx_assets_model").on(table.model),
  index("idx_assets_created_at").on(table.createdAt),
]);

export const insertAssetSchema = createInsertSchema(assets).omit({
  id: true,
});

export const updateAssetSchema = insertAssetSchema.partial();

export type InsertAsset = z.infer<typeof insertAssetSchema>;
export type UpdateAsset = z.infer<typeof updateAssetSchema>;
export type Asset = typeof assets.$inferSelect;

// Asset Dependencies table - CI 관계 관리
export const assetDependencies = pgTable("asset_dependencies", {
  id: serial("id").primaryKey(),
  parentAssetId: integer("parent_asset_id").notNull(),
  childAssetId: integer("child_asset_id").notNull(),
  dependencyType: text("dependency_type").notNull(), // 'depends_on', 'uses', 'connects_to', 'hosts'
  description: text("description"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_asset_dependencies_parent").on(table.parentAssetId),
  index("idx_asset_dependencies_child").on(table.childAssetId),
]);

export const insertAssetDependencySchema = createInsertSchema(assetDependencies).omit({
  id: true,
});

export type InsertAssetDependency = z.infer<typeof insertAssetDependencySchema>;
export type AssetDependency = typeof assetDependencies.$inferSelect;

// Problems table - 문제 관리
export const problems = pgTable("problems", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("조사중"), // 조사중, 근본원인분석중, 해결책개발중, 해결됨, 종료됨
  priority: text("priority").notNull().default("보통"),
  category: text("category"), // 하드웨어, 소프트웨어, 네트워크, 프로세스
  rootCause: text("root_cause"), // 근본 원인
  solution: text("solution"), // 영구 해결책
  workaround: text("workaround"), // 임시 해결책
  relatedIncidentIds: text("related_incident_ids"), // 관련 인시던트 JSON 배열
  relatedAssetIds: text("related_asset_ids"), // 관련 자산 JSON 배열
  assignedTo: text("assigned_to"),
  assignedToUsername: text("assigned_to_username"),
  createdBy: text("created_by").notNull(),
  createdByUsername: text("created_by_username").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  resolvedAt: integer("resolved_at"),
}, (table) => [
  index("idx_problems_status").on(table.status),
  index("idx_problems_priority").on(table.priority),
  index("idx_problems_category").on(table.category),
  index("idx_problems_created_at").on(table.createdAt),
]);

export const insertProblemSchema = createInsertSchema(problems).omit({
  id: true,
  createdBy: true,
  createdByUsername: true,
  createdAt: true,
  updatedAt: true,
});

export const updateProblemSchema = insertProblemSchema.partial();

export type InsertProblem = z.infer<typeof insertProblemSchema>;
export type UpdateProblem = z.infer<typeof updateProblemSchema>;
export type Problem = typeof problems.$inferSelect;

// Known Errors table - 알려진 오류
export const knownErrors = pgTable("known_errors", {
  id: serial("id").primaryKey(),
  problemId: integer("problem_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  symptoms: text("symptoms").notNull(), // 증상
  workaround: text("workaround"), // 임시 해결책
  resolution: text("resolution"), // 영구 해결책 (있는 경우)
  affectedSystems: text("affected_systems"), // JSON 배열
  status: text("status").notNull().default("활성"), // 활성, 해결됨, 종료됨
  createdBy: text("created_by").notNull(),
  createdByUsername: text("created_by_username").notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_known_errors_problem_id").on(table.problemId),
  index("idx_known_errors_status").on(table.status),
]);

export const insertKnownErrorSchema = createInsertSchema(knownErrors).omit({
  id: true,
  createdBy: true,
  createdByUsername: true,
  createdAt: true,
  updatedAt: true,
});

export const updateKnownErrorSchema = insertKnownErrorSchema.partial();

export type InsertKnownError = z.infer<typeof insertKnownErrorSchema>;
export type UpdateKnownError = z.infer<typeof updateKnownErrorSchema>;
export type KnownError = typeof knownErrors.$inferSelect;

// Announcements table - 공지사항 게시판
export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(), // 제목
  content: text("content").notNull(), // 내용
  createdBy: text("created_by").notNull(), // 작성자 ID
  createdByUsername: text("created_by_username").notNull(), // 작성자명
  createdAt: integer("created_at").notNull(), // 게시일자 (Unix timestamp)
  endDate: integer("end_date"), // 게시종료일자 (Unix timestamp, null = 종료일 없음)
  isActive: integer("is_active").notNull().default(1), // 활성 여부 (1: 활성, 0: 비활성)
  updatedAt: integer("updated_at").notNull(), // 수정일자
}, (table) => [
  index("idx_announcements_is_active").on(table.isActive),
  index("idx_announcements_created_at").on(table.createdAt),
  index("idx_announcements_end_date").on(table.endDate),
]);

export const insertAnnouncementSchema = createInsertSchema(announcements).omit({
  id: true,
  createdBy: true,
  createdByUsername: true,
  createdAt: true,
  updatedAt: true,
});

export const updateAnnouncementSchema = insertAnnouncementSchema.partial();

export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type UpdateAnnouncement = z.infer<typeof updateAnnouncementSchema>;
export type Announcement = typeof announcements.$inferSelect;

// AI Solutions table - AI 기반 해결책 제안
export const aiSolutions = pgTable("ai_solutions", {
  id: serial("id").primaryKey(),
  errorId: integer("error_id"),
  problemId: integer("problem_id"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  steps: text("steps"), // JSON 배열 - 해결 단계
  confidence: text("confidence").notNull(), // 0.0 ~ 1.0
  similarCaseIds: text("similar_case_ids"), // JSON 배열
  basedOn: text("based_on").notNull(), // 'similar_cases', 'knowledge_base', 'ml_model'
  metadata: text("metadata"), // JSON - AI 모델 정보
  feedback: text("feedback"), // 'helpful', 'not_helpful', 'partially_helpful'
  feedbackComment: text("feedback_comment"),
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_ai_solutions_error_id").on(table.errorId),
  index("idx_ai_solutions_problem_id").on(table.problemId),
  index("idx_ai_solutions_created_at").on(table.createdAt),
]);

export const insertAiSolutionSchema = createInsertSchema(aiSolutions).omit({
  id: true,
  createdAt: true,
});

export const updateAiSolutionSchema = insertAiSolutionSchema.partial();

export type InsertAiSolution = z.infer<typeof insertAiSolutionSchema>;
export type UpdateAiSolution = z.infer<typeof updateAiSolutionSchema>;
export type AiSolution = typeof aiSolutions.$inferSelect;

// Webhooks table - 외부 시스템 연동
export const webhooks = pgTable("webhooks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  method: text("method").notNull().default("POST"), // GET, POST, PUT, DELETE
  events: text("events").notNull(), // JSON 배열 - 트리거 이벤트들
  headers: text("headers"), // JSON 객체 - 커스텀 헤더
  payload: text("payload"), // JSON 템플릿
  status: text("status").notNull().default("활성"), // 활성, 비활성
  createdBy: text("created_by").notNull(),
  createdByUsername: text("created_by_username").notNull(),
  lastTriggered: integer("last_triggered"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_webhooks_status").on(table.status),
]);

export const insertWebhookSchema = createInsertSchema(webhooks).omit({
  id: true,
  createdBy: true,
  createdByUsername: true,
  createdAt: true,
  updatedAt: true,
});

export const updateWebhookSchema = insertWebhookSchema.partial();

export type InsertWebhook = z.infer<typeof insertWebhookSchema>;
export type UpdateWebhook = z.infer<typeof updateWebhookSchema>;
export type Webhook = typeof webhooks.$inferSelect;

// External Integrations table - 외부 시스템 통합
export const externalIntegrations = pgTable("external_integrations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // 'slack', 'email', 'jira', 'servicenow', 'custom'
  config: text("config").notNull(), // JSON - 설정 정보
  status: text("status").notNull().default("활성"), // 활성, 비활성, 오류
  apiKey: text("api_key"), // 암호화된 API 키
  createdBy: text("created_by").notNull(),
  createdByUsername: text("created_by_username").notNull(),
  lastSyncAt: integer("last_sync_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_external_integrations_type").on(table.type),
  index("idx_external_integrations_status").on(table.status),
]);

export const insertExternalIntegrationSchema = createInsertSchema(externalIntegrations).omit({
  id: true,
  createdBy: true,
  createdByUsername: true,
  createdAt: true,
  updatedAt: true,
});

export const updateExternalIntegrationSchema = insertExternalIntegrationSchema.partial();

export type InsertExternalIntegration = z.infer<typeof insertExternalIntegrationSchema>;
export type UpdateExternalIntegration = z.infer<typeof updateExternalIntegrationSchema>;
export type ExternalIntegration = typeof externalIntegrations.$inferSelect;

// Type interfaces for API responses
export interface ErrorStatsResponse {
  newErrors: number;
  inProgress: number;
  completed: number;
  onHold: number;
}

export interface ErrorListResponse {
  errors: Error[];
  total: number;
}

export interface WeeklyStatsResponse {
  week: string;
  errors: number;
  resolved: number;
}

export interface CategoryStatsResponse {
  category: string;
  count: number;
}

// ===== 멀티 서버 로그 수집 및 이상치 분석 시스템 =====

// Servers table - 서버 등록 및 상태 관리
export const servers = pgTable("servers", {
  id: serial("id").primaryKey(),
  serverId: text("server_id").unique().notNull(), // 고유 서버 식별자
  hostname: text("hostname").notNull(),
  ipAddress: text("ip_address"),
  port: integer("port"),
  type: text("type").notNull().default("client"), // 'central' | 'client'
  status: text("status").notNull().default("offline"), // 'online' | 'offline' | 'error'
  lastHeartbeat: integer("last_heartbeat"), // Unix timestamp
  metadata: text("metadata"), // JSON 문자열 (추가 정보)
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_servers_server_id").on(table.serverId),
  index("idx_servers_status").on(table.status),
  index("idx_servers_type").on(table.type),
]);

export const insertServerSchema = createInsertSchema(servers).omit({
  id: true,
});

export const updateServerSchema = insertServerSchema.partial();

export type InsertServer = z.infer<typeof insertServerSchema>;
export type UpdateServer = z.infer<typeof updateServerSchema>;
export type Server = typeof servers.$inferSelect;

// Server Logs table - 로그 수집 (Loki 백업용)
export const serverLogs = pgTable("server_logs", {
  id: serial("id").primaryKey(),
  serverId: text("server_id").notNull(),
  logLevel: text("log_level").notNull(), // 'error' | 'warn' | 'info' | 'debug'
  message: text("message").notNull(),
  source: text("source"), // 'application' | 'system' | 'nginx' | 'docker'
  timestamp: integer("timestamp").notNull(), // Unix timestamp
  metadata: text("metadata"), // JSON 문자열
  lokiQueryId: text("loki_query_id"), // Loki에서의 참조 ID (선택사항)
  createdAt: integer("created_at").notNull(),
}, (table) => [
  // 단일 인덱스
  index("idx_server_logs_server_id").on(table.serverId),
  index("idx_server_logs_timestamp").on(table.timestamp),
  index("idx_server_logs_log_level").on(table.logLevel),
  index("idx_server_logs_source").on(table.source),
  // 복합 인덱스 - 로그 조회 최적화
  index("idx_server_logs_server_timestamp").on(table.serverId, table.timestamp),
]);

export const insertServerLogSchema = createInsertSchema(serverLogs).omit({
  id: true,
});

export type InsertServerLog = z.infer<typeof insertServerLogSchema>;
export type ServerLog = typeof serverLogs.$inferSelect;

// Anomalies table - 이상치 탐지 결과
export const anomalies = pgTable("anomalies", {
  id: serial("id").primaryKey(),
  serverId: text("server_id").notNull(),
  anomalyType: text("anomaly_type").notNull(), // 'frequency' | 'latency' | 'pattern' | 'resource'
  severity: text("severity").notNull().default("medium"), // 'low' | 'medium' | 'high' | 'critical'
  detectedAt: integer("detected_at").notNull(), // Unix timestamp
  description: text("description").notNull(),
  metricName: text("metric_name"), // 측정 지표명
  metricValue: text("metric_value"), // 측정값 (숫자를 text로 저장)
  thresholdValue: text("threshold_value"), // 임계값 (숫자를 text로 저장)
  confidenceScore: text("confidence_score"), // 신뢰도 점수 0.0 ~ 1.0
  metadata: text("metadata"), // JSON 문자열 (추가 분석 데이터)
  resolved: integer("resolved").notNull().default(0), // 0: 미해결, 1: 해결
  resolvedAt: integer("resolved_at"), // Unix timestamp
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_anomalies_server_id").on(table.serverId),
  index("idx_anomalies_detected_at").on(table.detectedAt),
  index("idx_anomalies_severity").on(table.severity),
  index("idx_anomalies_anomaly_type").on(table.anomalyType),
  index("idx_anomalies_resolved").on(table.resolved),
]);

export const insertAnomalySchema = createInsertSchema(anomalies).omit({
  id: true,
});

export const updateAnomalySchema = insertAnomalySchema.partial();

export type InsertAnomaly = z.infer<typeof insertAnomalySchema>;
export type UpdateAnomaly = z.infer<typeof updateAnomalySchema>;
export type Anomaly = typeof anomalies.$inferSelect;

// Predictions table - 예측 분석 결과
export const predictions = pgTable("predictions", {
  id: serial("id").primaryKey(),
  serverId: text("server_id").notNull(),
  predictionType: text("prediction_type").notNull(), // 'error_rate' | 'resource_usage' | 'traffic'
  predictedAt: integer("predicted_at").notNull(), // 예측 시점 Unix timestamp
  predictionHorizon: text("prediction_horizon").notNull(), // '1h' | '24h' | '7d' | '30d'
  predictedValue: text("predicted_value").notNull(), // 예측값 (숫자를 text로 저장)
  confidenceIntervalLower: text("confidence_interval_lower"), // 신뢰구간 하한
  confidenceIntervalUpper: text("confidence_interval_upper"), // 신뢰구간 상한
  modelName: text("model_name").notNull(), // 'prophet' | 'arima' | 'lstm' | 'isolation_forest'
  metadata: text("metadata"), // JSON 문자열 (모델 파라미터, 정확도 등)
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_predictions_server_id").on(table.serverId),
  index("idx_predictions_predicted_at").on(table.predictedAt),
  index("idx_predictions_prediction_type").on(table.predictionType),
  index("idx_predictions_model_name").on(table.modelName),
]);

export const insertPredictionSchema = createInsertSchema(predictions).omit({
  id: true,
});

export type InsertPrediction = z.infer<typeof insertPredictionSchema>;
export type Prediction = typeof predictions.$inferSelect;

// Settings table - 시스템 설정 (부서, 시스템 목록 등)
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(), // 'departments' | 'systems'
  value: text("value").notNull(), // JSON 문자열로 저장
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const insertSettingSchema = createInsertSchema(settings).omit({
  id: true,
});

export type InsertSetting = z.infer<typeof insertSettingSchema>;
export type Setting = typeof settings.$inferSelect;

// AI Models table - AI 모델 관리
export const aiModels = pgTable("ai_models", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // 'llm' | 'clip' | 'ocr' | 'embedding'
  name: text("name").notNull(), // 모델명
  provider: text("provider").notNull(), // 'xenova' | 'meta' | 'openai' | 'google' | 'custom'
  version: text("version"), // 모델 버전
  source: text("source").notNull().default("local"), // 'local' | 'remote'
  modelPathOrEndpoint: text("model_path_or_endpoint").notNull(), // 로컬 파일 경로 또는 API 엔드포인트
  config: text("config"), // JSON 문자열로 저장된 추가 설정
  status: text("status").notNull().default("pending"), // 'compatible' | 'incompatible' | 'pending'
  enabled: integer("enabled").notNull().default(0), // 0: 비활성화, 1: 활성화
  validationMessage: text("validation_message"), // 검증 결과 메시지
  lastValidatedAt: integer("last_validated_at"), // Unix timestamp
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_ai_models_type").on(table.type),
  index("idx_ai_models_enabled").on(table.enabled),
  index("idx_ai_models_status").on(table.status),
]);

export const insertAiModelSchema = createInsertSchema(aiModels).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateAiModelSchema = insertAiModelSchema.partial();

export type InsertAiModel = z.infer<typeof insertAiModelSchema>;
export type UpdateAiModel = z.infer<typeof updateAiModelSchema>;
export type AiModel = typeof aiModels.$inferSelect;

// ==================== SLA Management Tables ====================

// SLA Policies table - SLA 정책 정의
export const slaPolicies = pgTable("sla_policies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // 정책 이름
  description: text("description"),
  priority: text("priority").notNull(), // 긴급, 높음, 보통, 낮음
  department: text("department"), // 부서 (시스템명) - null이면 전체 적용
  // 응답 시간 목표 (분 단위)
  responseTimeMinutes: integer("response_time_minutes").notNull(),
  // 해결 시간 목표 (분 단위)  
  resolutionTimeMinutes: integer("resolution_time_minutes").notNull(),
  // 운영 시간 설정
  operatingHours: text("operating_hours").notNull().default("24/7"), // '24/7' | 'business_hours'
  businessHoursStart: text("business_hours_start").default("09:00"), // HH:MM 형식
  businessHoursEnd: text("business_hours_end").default("18:00"), // HH:MM 형식
  businessDays: text("business_days").default("1,2,3,4,5"), // 0=일요일, 1=월요일, ..., 6=토요일 (JSON 배열)
  excludeHolidays: integer("exclude_holidays").notNull().default(1), // 0: 포함, 1: 제외
  // 경고 임계값 (%)
  warningThreshold: integer("warning_threshold").notNull().default(80), // SLA 80% 도달 시 경고
  // 활성화 상태
  isActive: integer("is_active").notNull().default(1), // 0: 비활성, 1: 활성
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (table) => [
  index("idx_sla_policies_priority").on(table.priority),
  index("idx_sla_policies_department").on(table.department),
  index("idx_sla_policies_is_active").on(table.isActive),
  index("idx_sla_policies_priority_dept").on(table.priority, table.department),
]);

export const insertSlaPolicySchema = createInsertSchema(slaPolicies).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const updateSlaPolicySchema = insertSlaPolicySchema.partial();

export type InsertSlaPolicy = z.infer<typeof insertSlaPolicySchema>;
export type UpdateSlaPolicy = z.infer<typeof updateSlaPolicySchema>;
export type SlaPolicy = typeof slaPolicies.$inferSelect;

// SLA Events table - SLA 이벤트 추적
export const slaEvents = pgTable("sla_events", {
  id: serial("id").primaryKey(),
  errorId: integer("error_id").notNull(),
  eventType: text("event_type").notNull(), // 'created', 'first_response', 'assigned', 'status_changed', 'paused', 'resumed', 'resolved'
  eventTime: integer("event_time").notNull(), // Unix timestamp
  userId: text("user_id"), // 이벤트를 발생시킨 사용자 ID
  username: text("username"), // 사용자 이름
  previousValue: text("previous_value"), // 변경 전 값
  newValue: text("new_value"), // 변경 후 값
  metadata: text("metadata"), // JSON 문자열 (추가 정보)
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_sla_events_error_id").on(table.errorId),
  index("idx_sla_events_event_type").on(table.eventType),
  index("idx_sla_events_event_time").on(table.eventTime),
  index("idx_sla_events_error_type").on(table.errorId, table.eventType),
]);

export const insertSlaEventSchema = createInsertSchema(slaEvents).omit({
  id: true,
  createdAt: true,
});

export type InsertSlaEvent = z.infer<typeof insertSlaEventSchema>;
export type SlaEvent = typeof slaEvents.$inferSelect;

// SLA Breaches table - SLA 위반 기록
export const slaBreaches = pgTable("sla_breaches", {
  id: serial("id").primaryKey(),
  errorId: integer("error_id").notNull(),
  breachType: text("breach_type").notNull(), // 'response' | 'resolution'
  slaPolicyId: integer("sla_policy_id").notNull(),
  targetTime: integer("target_time").notNull(), // 목표 시간 (Unix timestamp)
  actualTime: integer("actual_time"), // 실제 시간 (Unix timestamp) - null이면 아직 미완료
  breachTimeMinutes: integer("breach_time_minutes"), // 위반 시간 (분 단위)
  isResolved: integer("is_resolved").notNull().default(0), // 0: 미해결, 1: 해결됨
  escalated: integer("escalated").notNull().default(0), // 0: 미에스컬레이션, 1: 에스컬레이션됨
  escalatedTo: text("escalated_to"), // 에스컬레이션 대상 사용자 ID
  escalatedAt: integer("escalated_at"), // 에스컬레이션 시간
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_sla_breaches_error_id").on(table.errorId),
  index("idx_sla_breaches_breach_type").on(table.breachType),
  index("idx_sla_breaches_is_resolved").on(table.isResolved),
  index("idx_sla_breaches_escalated").on(table.escalated),
  index("idx_sla_breaches_created_at").on(table.createdAt),
]);

export const insertSlaBreachSchema = createInsertSchema(slaBreaches).omit({
  id: true,
  createdAt: true,
});

export type InsertSlaBreach = z.infer<typeof insertSlaBreachSchema>;
export type SlaBreach = typeof slaBreaches.$inferSelect;

// Holidays table - 공휴일 관리
export const holidays = pgTable("holidays", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // 공휴일 이름
  date: integer("date").notNull(), // Unix timestamp (날짜만 사용)
  isRecurring: integer("is_recurring").notNull().default(0), // 0: 일회성, 1: 매년 반복
  createdAt: integer("created_at").notNull(),
}, (table) => [
  index("idx_holidays_date").on(table.date),
  index("idx_holidays_is_recurring").on(table.isRecurring),
]);

export const insertHolidaySchema = createInsertSchema(holidays).omit({
  id: true,
  createdAt: true,
});

export type InsertHoliday = z.infer<typeof insertHolidaySchema>;
export type Holiday = typeof holidays.$inferSelect;

// System Settings table - 시스템 설정 (설치일, 라이선스 정보 등)
export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(), // 설정 키 (예: 'install_date', 'last_license_check')
  value: text("value").notNull(), // 설정 값 (JSON 문자열 또는 일반 텍스트)
  description: text("description"), // 설명
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_system_settings_key").on(table.key),
]);

export const insertSystemSettingSchema = createInsertSchema(systemSettings).omit({
  createdAt: true,
  updatedAt: true,
});

export type InsertSystemSetting = z.infer<typeof insertSystemSettingSchema>;
export type SystemSetting = typeof systemSettings.$inferSelect;

// Desk Users table - 신고자 전용 로그인 (오류 접수 시 자동 등록)
export const deskUsers = pgTable("desk_users", {
  id: serial("id").primaryKey(),
  reporterName: text("reporter_name").notNull(), // 신고자명 (문자)
  employeeId: text("employee_id").notNull().unique(), // 사번 (숫자이지만 앞자리 0 가능성으로 text)
  password: text("password").notNull(), // 해시된 비밀번호 (사번을 bcrypt로 해시)
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_desk_users_employee_id").on(table.employeeId),
  index("idx_desk_users_reporter_name").on(table.reporterName),
]);

export const insertDeskUserSchema = createInsertSchema(deskUsers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertDeskUser = z.infer<typeof insertDeskUserSchema>;
export type DeskUser = typeof deskUsers.$inferSelect;