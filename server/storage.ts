import {
  users,
  errors,
  analysisResults,
  comments,
  knowledgeBase,
  auditLogs,
  reports,
  changeRequests,
  changeApprovals,
  assets,
  assetDependencies,
  problems,
  knownErrors,
  announcements,
  aiSolutions,
  webhooks,
  externalIntegrations,
  servers,
  serverLogs,
  anomalies,
  predictions,
  settings,
  aiModels,
  slaPolicies,
  slaEvents,
  slaBreaches,
  holidays,
  deskUsers,
  type User,
  type UpsertUser,
  type InsertError,
  type UpdateError,
  type Error,
  type Comment,
  type InsertComment,
  type KnowledgeBase,
  type InsertKnowledgeBase,
  type UpdateKnowledgeBase,
  type AuditLog,
  type InsertAuditLog,
  type Report,
  type InsertReport,
  type ChangeRequest,
  type InsertChangeRequest,
  type UpdateChangeRequest,
  type ChangeApproval,
  type InsertChangeApproval,
  type Asset,
  type InsertAsset,
  type UpdateAsset,
  type AssetDependency,
  type InsertAssetDependency,
  type Problem,
  type InsertProblem,
  type UpdateProblem,
  type KnownError,
  type InsertKnownError,
  type UpdateKnownError,
  type Announcement,
  type InsertAnnouncement,
  type UpdateAnnouncement,
  type AiSolution,
  type InsertAiSolution,
  type UpdateAiSolution,
  type Webhook,
  type InsertWebhook,
  type UpdateWebhook,
  type ExternalIntegration,
  type InsertExternalIntegration,
  type UpdateExternalIntegration,
  type Server,
  type InsertServer,
  type UpdateServer,
  type ServerLog,
  type InsertServerLog,
  type Anomaly,
  type InsertAnomaly,
  type UpdateAnomaly,
  type Prediction,
  type InsertPrediction,
  type AiModel,
  type InsertAiModel,
  type UpdateAiModel,
  type SlaPolicy,
  type InsertSlaPolicy,
  type UpdateSlaPolicy,
  type SlaEvent,
  type InsertSlaEvent,
  type SlaBreach,
  type InsertSlaBreach,
  type Holiday,
  type InsertHoliday,
  type DeskUser,
  type InsertDeskUser,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, like, count, sql, gte, lte, isNotNull, ne, isNull, inArray } from "drizzle-orm";

export interface IStorage {
  // User operations - supports both Replit Auth and offline auth
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUsers(): Promise<User[]>;
  deleteUser(id: string): Promise<boolean>;
  deleteExpiredE2EAuthUsers(createdAtOrBefore: number): Promise<number>;
  
  // Desk User operations - for reporter login
  getDeskUserByEmployeeId(employeeId: string): Promise<DeskUser | undefined>;
  upsertDeskUser(employeeId: string, reporterName: string, password: string): Promise<DeskUser>;
  
  // Error operations
  createError(error: InsertError): Promise<Error>;
  getErrors(options?: {
    search?: string;
    status?: string;
    limit?: number;
    offset?: number;
    startDate?: string;
    endDate?: string;
  }): Promise<{ errors: Error[]; total: number }>;
  getError(id: number): Promise<Error | undefined>;
  getAllErrors(): Promise<Error[]>;
  getErrorsByIds(ids: number[]): Promise<Error[]>;
  updateError(id: number, updates: UpdateError): Promise<Error | undefined>;
  deleteError(id: number): Promise<boolean>;
  getErrorStats(): Promise<{
    newErrors: number;
    inProgress: number;
    completed: number;
    onHold: number;
  }>;
  getWeeklyStats(): Promise<Array<{ week: string; errors: number; resolved: number }>>;
  getCategoryStats(): Promise<Array<{ category: string; count: number }>>;
  getWeeklySchedule(): Promise<{
    days: Array<{
      date: string;
      dayOfWeek: string;
      scheduled: number;
      completed: number;
    }>;
    totalScheduled: number;
    totalCompleted: number;
  }>;
  
  // Analytics methods
  getTotalErrorCount(): Promise<number>;
  getResolvedErrorCount(): Promise<number>;
  getSystemDistribution(): Promise<Array<{ system: string; count: number }>>;
  saveAnalysisResult(data: {
    analysisType: string;
    period: string;
    data: any;
    metadata?: any;
  }): Promise<void>;
  
  // Raw query method for complex analytics
  query(sql: string): Promise<any[]>;
  
  // Comment operations
  createComment(comment: InsertComment): Promise<Comment>;
  getCommentsByErrorId(errorId: number): Promise<Comment[]>;
  deleteComment(id: number): Promise<boolean>;
  
  // Knowledge Base operations
  createKnowledgeBase(kb: InsertKnowledgeBase): Promise<KnowledgeBase>;
  getKnowledgeBases(options?: {
    search?: string;
    category?: string;
    department?: string; // 부서별 필터링
    limit?: number;
    offset?: number;
  }): Promise<{ items: KnowledgeBase[]; total: number }>;
  getKnowledgeBase(id: number): Promise<KnowledgeBase | undefined>;
  getUnvectorizedKnowledgeBases(): Promise<KnowledgeBase[]>;
  updateKnowledgeBase(id: number, updates: UpdateKnowledgeBase): Promise<KnowledgeBase | undefined>;
  deleteKnowledgeBase(id: number): Promise<boolean>;
  incrementKnowledgeBaseViews(id: number): Promise<void>;
  
  // Audit Log operations
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(options?: {
    userId?: string;
    resourceType?: string;
    action?: string;
    startDate?: number;
    endDate?: number;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }>;
  
  // Report operations
  createReport(report: InsertReport): Promise<Report>;
  getReports(options?: {
    reportType?: string;
    department?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ reports: Report[]; total: number }>;
  getReport(id: number): Promise<Report | undefined>;
  updateReport(id: number, updates: Partial<InsertReport>): Promise<Report | undefined>;
  deleteReport(id: number): Promise<boolean>;
  approveReport(id: number, approvedBy: string, approvedByUsername: string): Promise<Report | undefined>;
  rejectReport(id: number, reason: string, rejectedBy: string, rejectedByUsername: string): Promise<Report | undefined>;
  
  // Change Request operations
  createChangeRequest(changeRequest: InsertChangeRequest): Promise<ChangeRequest>;
  getChangeRequests(options?: {
    status?: string;
    changeType?: string;
    department?: string;
    riskLevel?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ changeRequests: ChangeRequest[]; total: number }>;
  getChangeRequest(id: number): Promise<ChangeRequest | undefined>;
  updateChangeRequest(id: number, updates: UpdateChangeRequest): Promise<ChangeRequest | undefined>;
  deleteChangeRequest(id: number): Promise<boolean>;
  approveChangeRequest(id: number, approvedBy: string, approvedByUsername: string): Promise<ChangeRequest | undefined>;
  rejectChangeRequest(id: number, reason: string): Promise<ChangeRequest | undefined>;
  
  // Change Approval operations
  createChangeApproval(approval: InsertChangeApproval): Promise<ChangeApproval>;
  getChangeApprovals(changeRequestId: number): Promise<ChangeApproval[]>;
  
  // Asset Dependency operations
  createAssetDependency(dependency: InsertAssetDependency): Promise<AssetDependency>;
  getAssetDependencies(assetId: number): Promise<{ parents: AssetDependency[]; children: AssetDependency[] }>;
  deleteAssetDependency(id: number): Promise<boolean>;
  
  // Problem operations
  createProblem(problem: InsertProblem): Promise<Problem>;
  getProblems(options?: {
    status?: string;
    priority?: string;
    category?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ problems: Problem[]; total: number }>;
  getProblem(id: number): Promise<Problem | undefined>;
  updateProblem(id: number, updates: UpdateProblem): Promise<Problem | undefined>;
  deleteProblem(id: number): Promise<boolean>;
  convertIncidentToProblem(errorId: number, userId: string, username: string): Promise<Problem>;
  
  // Known Error operations
  createKnownError(knownError: InsertKnownError): Promise<KnownError>;
  getKnownErrors(options?: {
    problemId?: number;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ knownErrors: KnownError[]; total: number }>;
  getKnownError(id: number): Promise<KnownError | undefined>;
  updateKnownError(id: number, updates: UpdateKnownError): Promise<KnownError | undefined>;
  deleteKnownError(id: number): Promise<boolean>;
  
  // AI Solution operations
  createAiSolution(solution: InsertAiSolution): Promise<AiSolution>;
  getAiSolutions(options?: {
    errorId?: number;
    problemId?: number;
    limit?: number;
  }): Promise<AiSolution[]>;
  getAiSolution(id: number): Promise<AiSolution | undefined>;
  updateAiSolution(id: number, updates: UpdateAiSolution): Promise<AiSolution | undefined>;
  provideSolutionFeedback(id: number, feedback: string, comment?: string): Promise<AiSolution | undefined>;
  
  // Webhook operations
  createWebhook(webhook: InsertWebhook): Promise<Webhook>;
  getWebhooks(options?: {
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ webhooks: Webhook[]; total: number }>;
  getWebhook(id: number): Promise<Webhook | undefined>;
  updateWebhook(id: number, updates: UpdateWebhook): Promise<Webhook | undefined>;
  deleteWebhook(id: number): Promise<boolean>;
  updateWebhookLastTriggered(id: number): Promise<Webhook | undefined>;
  
  // External Integration operations
  createExternalIntegration(integration: InsertExternalIntegration): Promise<ExternalIntegration>;
  getExternalIntegrations(options?: {
    type?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ integrations: ExternalIntegration[]; total: number }>;
  getExternalIntegration(id: number): Promise<ExternalIntegration | undefined>;
  updateExternalIntegration(id: number, updates: UpdateExternalIntegration): Promise<ExternalIntegration | undefined>;
  deleteExternalIntegration(id: number): Promise<boolean>;
  updateIntegrationLastSync(id: number): Promise<ExternalIntegration | undefined>;
  
  // Asset operations
  createAsset(asset: InsertAsset): Promise<Asset>;
  getAssets(options?: {
    type?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ assets: Asset[]; total: number }>;
  getAsset(id: number): Promise<Asset | undefined>;
  updateAsset(id: number, updates: UpdateAsset): Promise<Asset | undefined>;
  deleteAsset(id: number): Promise<boolean>;
  getAssetsByErrorId(errorId: number): Promise<Asset[]>;
  
  // Server operations
  registerServer(server: InsertServer): Promise<Server>;
  getServers(options?: {
    type?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ servers: Server[]; total: number }>;
  getServer(serverId: string): Promise<Server | undefined>;
  updateServer(serverId: string, updates: UpdateServer): Promise<Server | undefined>;
  deleteServer(serverId: string): Promise<boolean>;
  updateHeartbeat(serverId: string): Promise<Server | undefined>;
  
  // Server Log operations
  createServerLog(log: InsertServerLog): Promise<ServerLog>;
  getServerLogs(options?: {
    serverId?: string;
    logLevel?: string;
    source?: string;
    startTimestamp?: number;
    endTimestamp?: number;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: ServerLog[]; total: number }>;
  getServerLog(id: number): Promise<ServerLog | undefined>;
  
  // Anomaly operations
  createAnomaly(anomaly: InsertAnomaly): Promise<Anomaly>;
  getAnomalies(options?: {
    serverId?: string;
    severity?: string;
    anomalyType?: string;
    resolved?: boolean;
    startDate?: number;
    endDate?: number;
    limit?: number;
    offset?: number;
  }): Promise<{ anomalies: Anomaly[]; total: number }>;
  getAnomaly(id: number): Promise<Anomaly | undefined>;
  updateAnomaly(id: number, updates: UpdateAnomaly): Promise<Anomaly | undefined>;
  resolveAnomaly(id: number): Promise<Anomaly | undefined>;
  
  // Prediction operations
  createPrediction(prediction: InsertPrediction): Promise<Prediction>;
  getPredictions(options?: {
    serverId?: string;
    predictionType?: string;
    modelName?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ predictions: Prediction[]; total: number }>;
  getPrediction(id: number): Promise<Prediction | undefined>;
  getLatestPrediction(serverId: string, predictionType: string): Promise<Prediction | undefined>;
  
  // Settings operations (부서, 시스템 목록 관리)
  getSetting(key: string): Promise<string[] | null>;
  updateSetting(key: string, value: string[]): Promise<void>;

  // AI Model operations
  createAiModel(model: InsertAiModel): Promise<AiModel>;
  getAiModels(options?: {
    type?: string;
    enabled?: boolean;
    status?: string;
  }): Promise<AiModel[]>;
  getAiModel(id: number): Promise<AiModel | undefined>;
  getEnabledModelByType(type: string): Promise<AiModel | undefined>;
  updateAiModel(id: number, updates: UpdateAiModel): Promise<AiModel | undefined>;
  deleteAiModel(id: number): Promise<boolean>;

  // SLA Policy operations
  createSlaPolicy(policy: InsertSlaPolicy): Promise<SlaPolicy>;
  getAllSlaPolicies(): Promise<SlaPolicy[]>;
  getSlaPolicyById(id: number): Promise<SlaPolicy | undefined>;
  updateSlaPolicy(id: number, updates: UpdateSlaPolicy): Promise<SlaPolicy | undefined>;
  deleteSlaPolicy(id: number): Promise<boolean>;

  // SLA Event operations
  createSlaEvent(event: InsertSlaEvent): Promise<SlaEvent>;
  getSlaEventsByErrorId(errorId: number): Promise<SlaEvent[]>;

  // SLA Breach operations
  createSlaBreach(breach: InsertSlaBreach): Promise<SlaBreach>;
  getAllSlaBreaches(): Promise<SlaBreach[]>;
  getSlaBreachesByErrorId(errorId: number): Promise<SlaBreach[]>;

  // SLA Statistics
  getSlaStatistics(period: string, department?: string): Promise<any>;

  // Holiday operations
  createHoliday(holiday: InsertHoliday): Promise<Holiday>;
  getAllHolidays(): Promise<Holiday[]>;
  getHoliday(id: number): Promise<Holiday | undefined>;
  deleteHoliday(id: number): Promise<boolean>;

  // Announcement operations
  createAnnouncement(
    announcement: InsertAnnouncement & Pick<
      Announcement,
      "createdBy" | "createdByUsername" | "createdAt" | "updatedAt"
    >,
  ): Promise<Announcement>;
  getAnnouncements(options?: {
    includeInactive?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ announcements: Announcement[]; total: number }>;
  getActiveAnnouncements(limit?: number): Promise<Announcement[]>;
  getAnnouncement(id: number): Promise<Announcement | undefined>;
  updateAnnouncement(id: number, updates: UpdateAnnouncement): Promise<Announcement | undefined>;
  deleteAnnouncement(id: number): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    // SQLite에서는 날짜를 Unix timestamp로 저장
    const now = Math.floor(Date.now() / 1000);
    
    const [user] = await db
      .insert(users)
      .values({
        ...userData,
        createdAt: userData.createdAt || now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: now,
        },
      })
      .returning();
    return user;
  }

  async getUsers(): Promise<User[]> {
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    return allUsers;
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id)).returning();
    return result.length > 0;
  }

  async deleteExpiredE2EAuthUsers(createdAtOrBefore: number): Promise<number> {
    const result = await db
      .delete(users)
      .where(and(
        like(users.id, "e2e-auth-%"),
        like(users.username, "e2e-auth-%"),
        lte(users.createdAt, createdAtOrBefore),
      ))
      .returning({ id: users.id });
    return result.length;
  }

  // Desk User operations
  async getDeskUserByEmployeeId(employeeId: string): Promise<DeskUser | undefined> {
    const [deskUser] = await db.select().from(deskUsers).where(eq(deskUsers.employeeId, employeeId));
    return deskUser;
  }

  async upsertDeskUser(employeeId: string, reporterName: string, password: string): Promise<DeskUser> {
    const now = Date.now();
    
    const [deskUser] = await db
      .insert(deskUsers)
      .values({
        employeeId,
        reporterName,
        password,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: deskUsers.employeeId,
        set: {
          reporterName,
          password,
          updatedAt: now,
        },
      })
      .returning();
    return deskUser;
  }

  // Error operations
  async createError(error: InsertError): Promise<Error> {
    const [newError] = await db.insert(errors).values(error).returning();
    return newError;
  }

  async getErrors(options: {
    search?: string;
    status?: string | string[];
    system?: string;
    defectType?: string;
    defectGrade?: string;
    employeeId?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ errors: Error[]; total: number }> {
    const { search, status, system, defectType, defectGrade, employeeId, limit = 20, offset = 0 } = options;

    let whereConditions = [];
    
    // OCR 텍스트 검색을 위해 일단 기본 검색만 적용
    if (search) {
      whereConditions.push(
        or(
          like(errors.title, `%${search}%`),
          like(errors.content, `%${search}%`)
        )
      );
    }
    
    if (status) {
      if (Array.isArray(status)) {
        // 배열인 경우 inArray 사용
        if (status.length > 0) {
          whereConditions.push(inArray(errors.status, status));
        }
      } else if (status !== "모든 상태") {
        // 단일 값인 경우 eq 사용
        whereConditions.push(eq(errors.status, status));
      }
    }
    
    if (system && system !== "전체") {
      whereConditions.push(eq(errors.system, system));
    }
    
    if (defectType && defectType !== "전체") {
      whereConditions.push(eq(errors.defectType, defectType));
    }
    
    if (defectGrade && defectGrade !== "전체") {
      whereConditions.push(eq(errors.defectGrade, defectGrade));
    }
    
    if (employeeId) {
      whereConditions.push(eq(errors.employeeId, employeeId));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    // 먼저 기본 조건으로 데이터베이스 쿼리
    let errorResults = await db.select().from(errors)
      .where(whereClause)
      .orderBy(desc(errors.createdAt));

    // OCR 텍스트 검색을 위한 추가 필터링 (메모리에서 처리)
    if (search) {
      errorResults = errorResults.filter(error => {
        // 제목, 내용 검색은 이미 위에서 처리됨
        const titleMatch = error.title?.toLowerCase().includes(search.toLowerCase());
        const contentMatch = error.content?.toLowerCase().includes(search.toLowerCase());
        
        // imageMetadata의 OCR 텍스트 검색
        let imageOcrMatch = false;
        if (error.imageMetadata) {
          try {
            const metadata = JSON.parse(error.imageMetadata);
            imageOcrMatch = metadata.some((img: any) => 
              img.ocrText?.toLowerCase().includes(search.toLowerCase())
            );
          } catch (e) {
            // JSON 파싱 실패 시 무시
          }
        }
        
        // processingImageMetadata의 OCR 텍스트 검색
        let processingOcrMatch = false;
        if (error.processingImageMetadata) {
          try {
            const metadata = JSON.parse(error.processingImageMetadata);
            processingOcrMatch = metadata.some((img: any) => 
              img.ocrText?.toLowerCase().includes(search.toLowerCase())
            );
          } catch (e) {
            // JSON 파싱 실패 시 무시
          }
        }
        
        return titleMatch || contentMatch || imageOcrMatch || processingOcrMatch;
      });
    }

    const total = errorResults.length;
    const paginatedErrors = errorResults.slice(offset, offset + limit);

    return {
      errors: paginatedErrors,
      total: total
    };
  }

  async getError(id: number): Promise<Error | undefined> {
    const [error] = await db.select().from(errors).where(eq(errors.id, id));
    return error;
  }

  async getAllErrors(): Promise<Error[]> {
    const allErrors = await db.select().from(errors).orderBy(desc(errors.createdAt));
    return allErrors;
  }

  async getErrorsByIds(ids: number[]): Promise<Error[]> {
    if (ids.length === 0) {
      return [];
    }
    
    const selectedErrors = await db
      .select()
      .from(errors)
      .where(sql`${errors.id} IN (${sql.join(ids.map(id => sql`${id}`), sql`, `)})`)
      .orderBy(desc(errors.createdAt));
    
    return selectedErrors;
  }

  async updateError(id: number, updates: UpdateError): Promise<Error | undefined> {
    const now = Math.floor(Date.now() / 1000);
    const [updatedError] = await db
      .update(errors)
      .set({ ...updates, updatedAt: now })
      .where(eq(errors.id, id))
      .returning();
    return updatedError;
  }

  async deleteError(id: number): Promise<boolean> {
    const result = await db.delete(errors).where(eq(errors.id, id)).returning();
    return result.length > 0;
  }

  async getErrorStats(): Promise<{
    newErrors: number;
    inProgress: number;
    completed: number;
    onHold: number;
  }> {
    const stats = await db
      .select({
        status: errors.status,
        count: count()
      })
      .from(errors)
      .groupBy(errors.status);

    const result = {
      newErrors: 0,
      inProgress: 0,
      completed: 0,
      onHold: 0
    };

    stats.forEach(stat => {
      switch (stat.status) {
        case "신청":
          result.newErrors = stat.count;
          break;
        case "접수":
        case "처리중":
          result.inProgress += stat.count;
          break;
        case "완료":
          result.completed = stat.count;
          break;
        case "보류":
          result.onHold = stat.count;
          break;
      }
    });

    return result;
  }

  async getWeeklyStats(): Promise<Array<{ week: string; errors: number; resolved: number }>> {
    // 간단한 접근방식으로 변경: 실제 데이터를 주차별로 그룹화
    const now = new Date();
    const sevenWeeksAgo = new Date(now.getTime() - 7 * 7 * 24 * 60 * 60 * 1000);
    
    // 모든 오류를 조회하여 JavaScript에서 처리
    // createdAt이 null인 경우도 포함하도록 조건 수정
    const allErrors = await db
      .select({
        id: errors.id,
        createdAt: errors.createdAt,
        updatedAt: errors.updatedAt,
        status: errors.status
      })
      .from(errors)
      .where(
        or(
          gte(errors.createdAt, Math.floor(sevenWeeksAgo.getTime() / 1000)),
          isNull(errors.createdAt)
        )
      );
    

    // 주차별 데이터 계산
    const weekMap = new Map<string, { errors: number; resolved: number }>();

    // 최근 7주 데이터 초기화
    for (let i = 6; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const monday = new Date(weekStart);
      monday.setDate(monday.getDate() - monday.getDay() + 1);
      const weekLabel = `${monday.getMonth() + 1}월 ${monday.getDate()}일`;
      weekMap.set(weekLabel, { errors: 0, resolved: 0 });
    }

    // 오류 데이터 처리
    allErrors.forEach(error => {
      // createdAt이 null인 경우 현재 주차로 분류 (최근 생성된 오류들)
      const errorDate = error.createdAt ? new Date(error.createdAt * 1000) : new Date();
      
      const monday = new Date(errorDate);
      monday.setDate(monday.getDate() - monday.getDay() + 1);
      const weekLabel = `${monday.getMonth() + 1}월 ${monday.getDate()}일`;
      
      const weekStats = weekMap.get(weekLabel);
      if (weekStats) {
        weekStats.errors++;
        if (error.status === '완료') {
          weekStats.resolved++;
        }
      }
    });

    // 결과 배열로 변환
    const result: Array<{ week: string; errors: number; resolved: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const monday = new Date(weekStart);
      monday.setDate(monday.getDate() - monday.getDay() + 1);
      const weekLabel = `${monday.getMonth() + 1}월 ${monday.getDate()}일`;
      
      const stats = weekMap.get(weekLabel) || { errors: 0, resolved: 0 };
      result.push({
        week: weekLabel,
        errors: stats.errors,
        resolved: stats.resolved
      });
    }

    return result;
  }

  async getCategoryStats(): Promise<Array<{ category: string; count: number }>> {
    const stats = await db
      .select({
        system: errors.system,
        count: count()
      })
      .from(errors)
      .groupBy(errors.system);

    return stats.map(stat => ({
      category: stat.system,
      count: stat.count
    }));
  }

  async getWeeklySchedule(): Promise<{
    days: Array<{
      date: string;
      dayOfWeek: string;
      scheduled: number;
      completed: number;
    }>;
    totalScheduled: number;
    totalCompleted: number;
  }> {
    const now = new Date();
    const currentDay = now.getDay();
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;
    
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    monday.setHours(0, 0, 0, 0);
    
    const days = [];
    const dayNames = ['월', '화', '수', '목', '금'];
    let totalScheduled = 0;
    let totalCompleted = 0;
    
    for (let i = 0; i < 5; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      const dateStr = date.toISOString().split('T')[0];
      
      // Calculate Unix timestamps for start and end of day
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);
      const startTimestamp = Math.floor(dayStart.getTime() / 1000);
      const endTimestamp = Math.floor(dayEnd.getTime() / 1000);
      
      const scheduledResult = await db
        .select({ count: count() })
        .from(errors)
        .where(
          and(
            gte(errors.expectedCompletionDate, startTimestamp),
            sql`${errors.expectedCompletionDate} <= ${endTimestamp}`
          )
        );
      
      const completedResult = await db
        .select({ count: count() })
        .from(errors)
        .where(
          and(
            gte(errors.expectedCompletionDate, startTimestamp),
            sql`${errors.expectedCompletionDate} <= ${endTimestamp}`,
            eq(errors.status, "완료")
          )
        );
      
      const scheduled = scheduledResult[0]?.count || 0;
      const completed = completedResult[0]?.count || 0;
      
      totalScheduled += scheduled;
      totalCompleted += completed;
      
      days.push({
        date: dateStr,
        dayOfWeek: dayNames[i],
        scheduled,
        completed
      });
    }
    
    return {
      days,
      totalScheduled,
      totalCompleted
    };
  }

  // Analytics methods implementation
  async getTotalErrorCount(): Promise<number> {
    const result = await db.select({ count: count() }).from(errors);
    return result[0].count;
  }

  async getResolvedErrorCount(): Promise<number> {
    const result = await db
      .select({ count: count() })
      .from(errors)
      .where(eq(errors.status, "완료"));
    return result[0].count;
  }

  async getSystemDistribution(): Promise<Array<{ system: string; count: number }>> {
    const stats = await db
      .select({
        system: errors.system,
        count: count()
      })
      .from(errors)
      .groupBy(errors.system);

    return stats.map(stat => ({
      system: stat.system,
      count: stat.count
    }));
  }

  // 실제 과거 데이터 기반 트렌드 분석
  async getActualTrendsData(period: string = 'weekly'): Promise<{
    labels: string[];
    errorCounts: number[];
    resolvedCounts: number[];
    increasingSystems: Array<{ name: string; increase: number }>;
    decreasingSystems: Array<{ name: string; decrease: number }>;
  }> {
    const now = new Date();
    const periodCount = period === 'daily' ? 7 : period === 'weekly' ? 7 : 7;
    const labels: string[] = [];
    const errorCounts: number[] = [];
    const resolvedCounts: number[] = [];

    // 실제 기간별 데이터 수집
    for (let i = periodCount - 1; i >= 0; i--) {
      let startDate: Date, endDate: Date, label: string;

      if (period === 'daily') {
        startDate = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
        label = i === 0 ? '오늘' : `${i}일전`;
      } else {
        startDate = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
        endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
        label = i === 0 ? '이번주' : `${i}주전`;
      }

      // 해당 기간의 실제 오류 수 조회
      const totalInPeriod = await db
        .select({ count: count() })
        .from(errors)
        .where(
          and(
            gte(errors.createdAt, Math.floor(startDate.getTime() / 1000)),
            sql`${errors.createdAt} < ${Math.floor(endDate.getTime() / 1000)}`
          )
        );

      const resolvedInPeriod = await db
        .select({ count: count() })
        .from(errors)
        .where(
          and(
            gte(errors.createdAt, Math.floor(startDate.getTime() / 1000)),
            sql`${errors.createdAt} < ${Math.floor(endDate.getTime() / 1000)}`,
            eq(errors.status, "완료")
          )
        );

      labels.push(label);
      errorCounts.push(totalInPeriod[0].count);
      resolvedCounts.push(resolvedInPeriod[0].count);
    }

    // 시스템별 증가/감소 분석
    const currentSystemStats = await this.getCategoryStats();
    const prevWeekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const prevSystemStats = await db
      .select({
        system: errors.system,
        count: count()
      })
      .from(errors)
      .where(sql`${errors.createdAt} < ${Math.floor(prevWeekStart.getTime() / 1000)}`)
      .groupBy(errors.system);

    const increasingSystems: Array<{ name: string; increase: number }> = [];
    const decreasingSystems: Array<{ name: string; decrease: number }> = [];

    currentSystemStats.forEach(current => {
      const prev = prevSystemStats.find(p => p.system === current.category);
      const prevCount = prev ? prev.count : 0;
      const change = current.count - prevCount;
      
      if (change > 0 && increasingSystems.length < 3) {
        increasingSystems.push({ name: current.category, increase: change });
      } else if (change < 0 && decreasingSystems.length < 3) {
        decreasingSystems.push({ name: current.category, decrease: Math.abs(change) });
      }
    });

    return {
      labels,
      errorCounts,
      resolvedCounts,
      increasingSystems,
      decreasingSystems
    };
  }

  // 실제 데이터 기반 AI 예측
  async getSmartPredictions(): Promise<{
    labels: string[];
    actual: (number | null)[];
    predicted: (number | null)[];
    nextWeekErrors: number;
    riskLevel: 'high' | 'medium' | 'low';
    confidence: number;
    recommendations: string[];
  }> {
    // 최근 4주간 실제 데이터 수집
    const now = new Date();
    const weeklyData: number[] = [];
    
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
      
      const weekCount = await db
        .select({ count: count() })
        .from(errors)
        .where(
          and(
            gte(errors.createdAt, Math.floor(weekStart.getTime() / 1000)),
            sql`${errors.createdAt} < ${Math.floor(weekEnd.getTime() / 1000)}`
          )
        );
      
      weeklyData.push(weekCount[0].count);
    }

    // 트렌드 분석 및 예측
    const trend = weeklyData.length >= 2 ? weeklyData[weeklyData.length - 1] - weeklyData[weeklyData.length - 2] : 0;
    const avgWeekly = weeklyData.reduce((a, b) => a + b, 0) / weeklyData.length;
    
    // 예측 알고리즘 (단순 선형 트렌드 + 평균 회귀)
    const nextWeekErrors = Math.max(0, Math.round(avgWeekly + trend * 0.7));
    const week2Errors = Math.max(0, Math.round(avgWeekly + trend * 0.5));
    const week3Errors = Math.max(0, Math.round(avgWeekly + trend * 0.3));

    // 리스크 레벨 계산
    const riskLevel: 'high' | 'medium' | 'low' = 
      nextWeekErrors > avgWeekly * 1.5 ? 'high' :
      nextWeekErrors > avgWeekly * 1.2 ? 'medium' : 'low';

    // 시스템별 분석 기반 권고사항
    const systemStats = await this.getCategoryStats();
    const topSystem = systemStats[0]?.category || '시스템';
    const totalErrors = await this.getTotalErrorCount();
    const resolvedErrors = await this.getResolvedErrorCount();
    
    const recommendations = [
      `${topSystem} 시스템이 ${systemStats[0]?.count || 0}건으로 가장 많은 오류 발생 - 우선 점검 필요`,
      `전체 ${totalErrors}건 중 ${resolvedErrors}건 완료 (${Math.round(resolvedErrors / Math.max(totalErrors, 1) * 100)}% 해결률)`,
      trend > 0 ? '오류 증가 추세 - 예방 조치 강화 필요' : '오류 감소 추세 - 현재 대응 체계 유지'
    ];

    return {
      labels: ['3주전', '2주전', '1주전', '현재', '1주후', '2주후', '3주후'],
      actual: [...weeklyData, null, null, null],
      predicted: [null, null, null, null, nextWeekErrors, week2Errors, week3Errors],
      nextWeekErrors,
      riskLevel,
      confidence: Math.min(95, Math.max(60, 85 - Math.abs(trend) * 5)), // 트렌드 변동성에 따른 신뢰도
      recommendations
    };
  }

  // 유사한 이미지가 포함된 오류들을 검색하는 함수
  async findSimilarImageErrors(imagePath: string): Promise<any[]> {
    try {
      // 현재 이미지의 파일명 추출
      const currentImageName = imagePath.split('/').pop()?.toLowerCase() || '';
      const currentImageExt = currentImageName.split('.').pop() || '';
      
      // 첨부파일이 있는 모든 오류 조회
      const allErrors = await db
        .select()
        .from(errors)
        .where(
          and(
            isNotNull(errors.attachments),
            ne(errors.attachments, ''),
            ne(errors.attachments, 'null')
          )
        )
        .orderBy(desc(errors.createdAt));

      const similarErrors = [];
      
      for (const error of allErrors) {
        try {
          // attachments JSON 파싱
          let attachments: string[] = [];
          if (typeof error.attachments === 'string' && error.attachments) {
            attachments = JSON.parse(error.attachments);
          } else if (Array.isArray(error.attachments)) {
            attachments = error.attachments;
          }
          
          // 유사성 검사 (파일명, 확장자 기반 단순 매칭)
          const isSimilar = attachments.some(attachment => {
            const attachmentName = attachment.split('/').pop()?.toLowerCase() || '';
            const attachmentExt = attachmentName.split('.').pop() || '';
            
            // 같은 확장자이고 파일명이 유사한 경우 (현재는 단순 확장자 매치)
            return attachmentExt === currentImageExt;
          });
          
          if (isSimilar && attachments.length > 0) {
            similarErrors.push(error);
          }
        } catch (parseError) {
          // JSON 파싱 실패 시 건너뛰기
          continue;
        }
      }
      
      // 최근 순으로 최대 10개까지 반환
      return similarErrors.slice(0, 10);
      
    } catch (error) {
      console.error('Error finding similar image errors:', error);
      return [];
    }
  }

  async saveAnalysisResult(data: {
    analysisType: string;
    period: string;
    data: any;
    metadata?: any;
  }): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    await db.insert(analysisResults).values({
      analysisType: data.analysisType,
      period: data.period,
      data: JSON.stringify(data.data),
      metadata: JSON.stringify(data.metadata || {}),
      createdAt: now
    });
  }
  
  async query(sqlQuery: string): Promise<any[]> {
    try {
      // SQLite에서는 raw query 실행 방식이 다름
      return [];
    } catch (error) {
      console.error('Database query error:', error);
      return [];
    }
  }

  // Comment operations
  async createComment(comment: InsertComment): Promise<Comment> {
    const [newComment] = await db.insert(comments).values(comment).returning();
    return newComment;
  }

  async getCommentsByErrorId(errorId: number): Promise<Comment[]> {
    return await db
      .select()
      .from(comments)
      .where(eq(comments.errorId, errorId))
      .orderBy(desc(comments.createdAt));
  }

  async deleteComment(id: number): Promise<boolean> {
    try {
      await db.delete(comments).where(eq(comments.id, id));
      return true;
    } catch {
      return false;
    }
  }

  // Knowledge Base operations
  async createKnowledgeBase(kb: InsertKnowledgeBase): Promise<KnowledgeBase> {
    const [newKB] = await db.insert(knowledgeBase).values(kb).returning();
    return newKB;
  }

  async getKnowledgeBases(options: {
    search?: string;
    category?: string;
    department?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ items: KnowledgeBase[]; total: number }> {
    const { search, category, department, limit = 20, offset = 0 } = options;

    let whereConditions = [];

    if (search) {
      whereConditions.push(
        or(
          like(knowledgeBase.title, `%${search}%`),
          like(knowledgeBase.content, `%${search}%`),
          like(knowledgeBase.tags, `%${search}%`)
        )
      );
    }

    if (category) {
      whereConditions.push(eq(knowledgeBase.category, category));
    }

    if (department) {
      whereConditions.push(eq(knowledgeBase.department, department));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const items = await db
      .select()
      .from(knowledgeBase)
      .where(whereClause)
      .orderBy(desc(knowledgeBase.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(knowledgeBase)
      .where(whereClause);

    return { items, total };
  }

  async getKnowledgeBase(id: number): Promise<KnowledgeBase | undefined> {
    const [kb] = await db.select().from(knowledgeBase).where(eq(knowledgeBase.id, id));
    return kb;
  }

  async getUnvectorizedKnowledgeBases(): Promise<KnowledgeBase[]> {
    return await db
      .select()
      .from(knowledgeBase)
      .where(eq(knowledgeBase.isVectorized, 0))
      .orderBy(knowledgeBase.createdAt);
  }

  async updateKnowledgeBase(id: number, updates: UpdateKnowledgeBase): Promise<KnowledgeBase | undefined> {
    const now = Math.floor(Date.now() / 1000);
    const [updated] = await db
      .update(knowledgeBase)
      .set({ ...updates, updatedAt: now })
      .where(eq(knowledgeBase.id, id))
      .returning();
    return updated;
  }

  async deleteKnowledgeBase(id: number): Promise<boolean> {
    try {
      await db.delete(knowledgeBase).where(eq(knowledgeBase.id, id));
      return true;
    } catch {
      return false;
    }
  }

  async incrementKnowledgeBaseViews(id: number): Promise<void> {
    await db
      .update(knowledgeBase)
      .set({ views: sql`${knowledgeBase.views} + 1` })
      .where(eq(knowledgeBase.id, id));
  }

  // Audit Log operations
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [newLog] = await db.insert(auditLogs).values(log).returning();
    return newLog;
  }

  async getAuditLogs(options: {
    userId?: string;
    resourceType?: string;
    action?: string;
    startDate?: number;
    endDate?: number;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ logs: AuditLog[]; total: number }> {
    const { userId, resourceType, action, startDate, endDate, limit = 50, offset = 0 } = options;

    let whereConditions = [];

    if (userId) {
      whereConditions.push(eq(auditLogs.userId, userId));
    }

    if (resourceType) {
      whereConditions.push(eq(auditLogs.resourceType, resourceType));
    }

    if (action) {
      whereConditions.push(eq(auditLogs.action, action));
    }

    if (startDate) {
      whereConditions.push(gte(auditLogs.timestamp, startDate));
    }

    if (endDate) {
      whereConditions.push(gte(auditLogs.timestamp, endDate));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const logs = await db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.timestamp))
      .limit(limit)
      .offset(offset);

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(auditLogs)
      .where(whereClause);

    return { logs, total };
  }

  // Report operations
  async createReport(report: InsertReport): Promise<Report> {
    const [newReport] = await db.insert(reports).values(report).returning();
    return newReport;
  }

  async getReports(options: {
    reportType?: string;
    department?: string;
    status?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ reports: Report[]; total: number }> {
    const { reportType, department, status, limit = 20, offset = 0 } = options;

    let whereConditions = [];

    if (reportType) {
      whereConditions.push(eq(reports.type, reportType));
    }

    if (department) {
      whereConditions.push(eq(reports.department, department));
    }

    if (status) {
      whereConditions.push(eq(reports.status, status));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const reportList = await db
      .select()
      .from(reports)
      .where(whereClause)
      .orderBy(desc(reports.timestamp))
      .limit(limit)
      .offset(offset);

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(reports)
      .where(whereClause);

    return { reports: reportList, total };
  }

  async getReport(id: number): Promise<Report | undefined> {
    const [report] = await db.select().from(reports).where(eq(reports.id, id));
    return report;
  }

  async updateReport(id: number, updates: Partial<InsertReport>): Promise<Report | undefined> {
    const [updated] = await db
      .update(reports)
      .set(updates)
      .where(eq(reports.id, id))
      .returning();
    return updated;
  }

  async deleteReport(id: number): Promise<boolean> {
    try {
      await db.delete(reports).where(eq(reports.id, id));
      return true;
    } catch {
      return false;
    }
  }

  async approveReport(id: number, approvedBy: string, approvedByUsername: string): Promise<Report | undefined> {
    const approvalDate = Math.floor(Date.now() / 1000);
    const [updated] = await db
      .update(reports)
      .set({
        status: "승인됨",
        approvedBy,
        approvedByUsername,
        approvalDate,
      })
      .where(eq(reports.id, id))
      .returning();
    return updated;
  }

  async rejectReport(id: number, reason: string, rejectedBy: string, rejectedByUsername: string): Promise<Report | undefined> {
    const [updated] = await db
      .update(reports)
      .set({
        status: "거부됨",
        approvedBy: rejectedBy,
        approvedByUsername: rejectedByUsername,
        rejectionReason: reason,
        approvalDate: Math.floor(Date.now() / 1000),
      })
      .where(eq(reports.id, id))
      .returning();
    return updated;
  }

  // Change Request operations
  async createChangeRequest(changeRequest: InsertChangeRequest): Promise<ChangeRequest> {
    const [newChangeRequest] = await db.insert(changeRequests).values(changeRequest).returning();
    return newChangeRequest;
  }

  async getChangeRequests(options: {
    status?: string;
    changeType?: string;
    department?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ changeRequests: ChangeRequest[]; total: number }> {
    const { status, changeType, department, limit = 20, offset = 0 } = options;

    let whereConditions = [];

    if (status) {
      whereConditions.push(eq(changeRequests.status, status));
    }

    if (changeType) {
      whereConditions.push(eq(changeRequests.changeType, changeType));
    }

    if (department) {
      whereConditions.push(eq(changeRequests.department, department));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const changeRequestList = await db
      .select()
      .from(changeRequests)
      .where(whereClause)
      .orderBy(desc(changeRequests.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(changeRequests)
      .where(whereClause);

    return { changeRequests: changeRequestList, total };
  }

  async getChangeRequest(id: number): Promise<ChangeRequest | undefined> {
    const [changeRequest] = await db.select().from(changeRequests).where(eq(changeRequests.id, id));
    return changeRequest;
  }

  async updateChangeRequest(id: number, updates: UpdateChangeRequest): Promise<ChangeRequest | undefined> {
    const [updated] = await db
      .update(changeRequests)
      .set({ ...updates, updatedAt: Math.floor(Date.now() / 1000) })
      .where(eq(changeRequests.id, id))
      .returning();
    return updated;
  }

  async deleteChangeRequest(id: number): Promise<boolean> {
    try {
      await db.delete(changeRequests).where(eq(changeRequests.id, id));
      return true;
    } catch {
      return false;
    }
  }

  async approveChangeRequest(id: number, approvedBy: string, approvedByUsername: string): Promise<ChangeRequest | undefined> {
    const approvalDate = Math.floor(Date.now() / 1000);
    const [updated] = await db
      .update(changeRequests)
      .set({
        status: "승인됨",
        approvedBy,
        approvedByUsername,
        approvalDate,
        updatedAt: approvalDate,
      })
      .where(eq(changeRequests.id, id))
      .returning();
    return updated;
  }

  // Asset operations
  async createAsset(asset: InsertAsset): Promise<Asset> {
    const [newAsset] = await db.insert(assets).values(asset).returning();
    return newAsset;
  }

  async getAssets(options: {
    type?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ assets: Asset[]; total: number }> {
    const { type, status, search, limit = 20, offset = 0 } = options;

    let whereConditions = [];

    if (type) {
      whereConditions.push(eq(assets.type, type));
    }

    if (status) {
      whereConditions.push(eq(assets.status, status));
    }

    if (search) {
      whereConditions.push(
        or(
          like(assets.name, `%${search}%`),
          like(assets.serialNumber, `%${search}%`),
          like(assets.model, `%${search}%`)
        )!
      );
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const assetList = await db
      .select()
      .from(assets)
      .where(whereClause)
      .orderBy(desc(assets.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(assets)
      .where(whereClause);

    return { assets: assetList, total };
  }

  async getAsset(id: number): Promise<Asset | undefined> {
    const [asset] = await db.select().from(assets).where(eq(assets.id, id));
    return asset;
  }

  async updateAsset(id: number, updates: UpdateAsset): Promise<Asset | undefined> {
    const [updated] = await db
      .update(assets)
      .set({ ...updates, updatedAt: Math.floor(Date.now() / 1000) })
      .where(eq(assets.id, id))
      .returning();
    return updated;
  }

  async deleteAsset(id: number): Promise<boolean> {
    try {
      await db.delete(assets).where(eq(assets.id, id));
      return true;
    } catch {
      return false;
    }
  }

  async getAssetsByErrorId(errorId: number): Promise<Asset[]> {
    // 오류 ID가 relatedErrorIds JSON 배열에 포함된 자산들을 찾습니다
    const allAssets = await db.select().from(assets).where(isNotNull(assets.relatedErrorIds));
    
    return allAssets.filter((asset) => {
      if (!asset.relatedErrorIds) return false;
      try {
        const errorIds = JSON.parse(asset.relatedErrorIds);
        return errorIds.includes(errorId);
      } catch {
        return false;
      }
    });
  }

  // Server operations
  async registerServer(serverData: InsertServer): Promise<Server> {
    const now = Math.floor(Date.now() / 1000);
    
    const [server] = await db
      .insert(servers)
      .values({
        ...serverData,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: servers.serverId,
        set: {
          ...serverData,
          updatedAt: now,
        },
      })
      .returning();
    return server;
  }

  async getServers(options: {
    type?: string;
    status?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ servers: Server[]; total: number }> {
    const { type, status, limit = 100, offset = 0 } = options;

    let conditions: any[] = [];

    if (type) {
      conditions.push(eq(servers.type, type));
    }
    if (status) {
      conditions.push(eq(servers.status, status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(servers).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(servers.createdAt))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(servers).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      servers: results,
      total: countResult?.count || 0,
    };
  }

  async getServer(serverId: string): Promise<Server | undefined> {
    const [server] = await db
      .select()
      .from(servers)
      .where(eq(servers.serverId, serverId));
    return server;
  }

  async updateServer(serverId: string, updates: UpdateServer): Promise<Server | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(servers)
      .set({ ...updates, updatedAt: now })
      .where(eq(servers.serverId, serverId))
      .returning();
    return updated;
  }

  async deleteServer(serverId: string): Promise<boolean> {
    try {
      await db.delete(servers).where(eq(servers.serverId, serverId));
      return true;
    } catch {
      return false;
    }
  }

  async updateHeartbeat(serverId: string): Promise<Server | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(servers)
      .set({
        lastHeartbeat: now,
        status: 'online',
        updatedAt: now,
      })
      .where(eq(servers.serverId, serverId))
      .returning();
    return updated;
  }

  // Server Log operations
  async createServerLog(logData: InsertServerLog): Promise<ServerLog> {
    const now = Math.floor(Date.now() / 1000);
    
    const [log] = await db
      .insert(serverLogs)
      .values({
        ...logData,
        createdAt: now,
      })
      .returning();
    return log;
  }

  async getServerLogs(options: {
    serverId?: string;
    logLevel?: string;
    source?: string;
    startTimestamp?: number;
    endTimestamp?: number;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ logs: ServerLog[]; total: number }> {
    const { serverId, logLevel, source, startTimestamp, endTimestamp, limit = 100, offset = 0 } = options;

    let conditions: any[] = [];

    if (serverId) {
      conditions.push(eq(serverLogs.serverId, serverId));
    }
    if (logLevel) {
      conditions.push(eq(serverLogs.logLevel, logLevel));
    }
    if (source) {
      conditions.push(eq(serverLogs.source, source));
    }
    if (startTimestamp) {
      conditions.push(gte(serverLogs.timestamp, startTimestamp));
    }
    if (endTimestamp) {
      conditions.push(sql`${serverLogs.timestamp} <= ${endTimestamp}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(serverLogs).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(serverLogs.timestamp))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(serverLogs).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      logs: results,
      total: countResult?.count || 0,
    };
  }

  async getServerLog(id: number): Promise<ServerLog | undefined> {
    const [log] = await db
      .select()
      .from(serverLogs)
      .where(eq(serverLogs.id, id));
    return log;
  }

  // Anomaly operations
  async createAnomaly(anomalyData: InsertAnomaly): Promise<Anomaly> {
    const now = Math.floor(Date.now() / 1000);
    
    const [anomaly] = await db
      .insert(anomalies)
      .values({
        ...anomalyData,
        createdAt: now,
      })
      .returning();
    return anomaly;
  }

  async getAnomalies(options: {
    serverId?: string;
    severity?: string;
    anomalyType?: string;
    resolved?: boolean;
    startDate?: number;
    endDate?: number;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ anomalies: Anomaly[]; total: number }> {
    const { serverId, severity, anomalyType, resolved, startDate, endDate, limit = 100, offset = 0 } = options;

    let conditions: any[] = [];

    if (serverId) {
      conditions.push(eq(anomalies.serverId, serverId));
    }
    if (severity) {
      conditions.push(eq(anomalies.severity, severity));
    }
    if (anomalyType) {
      conditions.push(eq(anomalies.anomalyType, anomalyType));
    }
    if (resolved !== undefined) {
      conditions.push(eq(anomalies.resolved, resolved ? 1 : 0));
    }
    if (startDate) {
      conditions.push(gte(anomalies.detectedAt, startDate));
    }
    if (endDate) {
      conditions.push(sql`${anomalies.detectedAt} <= ${endDate}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(anomalies).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(anomalies.detectedAt))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(anomalies).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      anomalies: results,
      total: countResult?.count || 0,
    };
  }

  async getAnomaly(id: number): Promise<Anomaly | undefined> {
    const [anomaly] = await db
      .select()
      .from(anomalies)
      .where(eq(anomalies.id, id));
    return anomaly;
  }

  async updateAnomaly(id: number, updates: UpdateAnomaly): Promise<Anomaly | undefined> {
    const [updated] = await db
      .update(anomalies)
      .set(updates)
      .where(eq(anomalies.id, id))
      .returning();
    return updated;
  }

  async resolveAnomaly(id: number): Promise<Anomaly | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [resolved] = await db
      .update(anomalies)
      .set({
        resolved: 1,
        resolvedAt: now,
      })
      .where(eq(anomalies.id, id))
      .returning();
    return resolved;
  }

  // Prediction operations
  async createPrediction(predictionData: InsertPrediction): Promise<Prediction> {
    const now = Math.floor(Date.now() / 1000);
    
    const [prediction] = await db
      .insert(predictions)
      .values({
        ...predictionData,
        createdAt: now,
      })
      .returning();
    return prediction;
  }

  async getPredictions(options: {
    serverId?: string;
    predictionType?: string;
    modelName?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ predictions: Prediction[]; total: number }> {
    const { serverId, predictionType, modelName, limit = 100, offset = 0 } = options;

    let conditions: any[] = [];

    if (serverId) {
      conditions.push(eq(predictions.serverId, serverId));
    }
    if (predictionType) {
      conditions.push(eq(predictions.predictionType, predictionType));
    }
    if (modelName) {
      conditions.push(eq(predictions.modelName, modelName));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(predictions).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(predictions.predictedAt))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(predictions).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      predictions: results,
      total: countResult?.count || 0,
    };
  }

  async getPrediction(id: number): Promise<Prediction | undefined> {
    const [prediction] = await db
      .select()
      .from(predictions)
      .where(eq(predictions.id, id));
    return prediction;
  }

  async getLatestPrediction(serverId: string, predictionType: string): Promise<Prediction | undefined> {
    const [prediction] = await db
      .select()
      .from(predictions)
      .where(
        and(
          eq(predictions.serverId, serverId),
          eq(predictions.predictionType, predictionType)
        )
      )
      .orderBy(desc(predictions.predictedAt))
      .limit(1);
    return prediction;
  }

  // Enhanced Change Request operations
  async rejectChangeRequest(id: number, reason: string): Promise<ChangeRequest | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [rejected] = await db
      .update(changeRequests)
      .set({
        status: "거부됨",
        rejectionReason: reason,
        updatedAt: now,
      })
      .where(eq(changeRequests.id, id))
      .returning();
    return rejected;
  }

  // Change Approval operations
  async createChangeApproval(approvalData: InsertChangeApproval): Promise<ChangeApproval> {
    const [approval] = await db
      .insert(changeApprovals)
      .values(approvalData)
      .returning();
    return approval;
  }

  async getChangeApprovals(changeRequestId: number): Promise<ChangeApproval[]> {
    const approvals = await db
      .select()
      .from(changeApprovals)
      .where(eq(changeApprovals.changeRequestId, changeRequestId))
      .orderBy(desc(changeApprovals.approvedAt));
    return approvals;
  }

  // Asset Dependency operations
  async createAssetDependency(dependencyData: InsertAssetDependency): Promise<AssetDependency> {
    const now = Math.floor(Date.now() / 1000);
    
    const [dependency] = await db
      .insert(assetDependencies)
      .values({
        ...dependencyData,
        createdAt: now,
      })
      .returning();
    return dependency;
  }

  async getAssetDependencies(assetId: number): Promise<{ parents: AssetDependency[]; children: AssetDependency[] }> {
    const parents = await db
      .select()
      .from(assetDependencies)
      .where(eq(assetDependencies.childAssetId, assetId));

    const children = await db
      .select()
      .from(assetDependencies)
      .where(eq(assetDependencies.parentAssetId, assetId));

    return { parents, children };
  }

  async deleteAssetDependency(id: number): Promise<boolean> {
    const result = await db
      .delete(assetDependencies)
      .where(eq(assetDependencies.id, id));
    return true;
  }

  // Problem operations
  async createProblem(problemData: InsertProblem): Promise<Problem> {
    const now = Math.floor(Date.now() / 1000);
    
    const [problem] = await db
      .insert(problems)
      .values({
        ...problemData,
        createdAt: now,
        updatedAt: now,
      } as any)
      .returning();
    return problem;
  }

  async getProblems(options: {
    status?: string;
    priority?: string;
    category?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ problems: Problem[]; total: number }> {
    const { status, priority, category, limit = 50, offset = 0 } = options;

    let conditions: any[] = [];

    if (status) {
      conditions.push(eq(problems.status, status));
    }
    if (priority) {
      conditions.push(eq(problems.priority, priority));
    }
    if (category) {
      conditions.push(eq(problems.category, category));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(problems).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(problems.createdAt))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(problems).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      problems: results,
      total: countResult?.count || 0,
    };
  }

  async getProblem(id: number): Promise<Problem | undefined> {
    const [problem] = await db
      .select()
      .from(problems)
      .where(eq(problems.id, id));
    return problem;
  }

  async updateProblem(id: number, updates: UpdateProblem): Promise<Problem | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(problems)
      .set({
        ...updates,
        updatedAt: now,
      })
      .where(eq(problems.id, id))
      .returning();
    return updated;
  }

  async deleteProblem(id: number): Promise<boolean> {
    await db
      .delete(problems)
      .where(eq(problems.id, id));
    return true;
  }

  async convertIncidentToProblem(errorId: number, userId: string, username: string): Promise<Problem> {
    const error = await this.getError(errorId);
    if (!error) {
      throw new Error("Error not found");
    }

    const now = Math.floor(Date.now() / 1000);
    
    const [problem] = await db
      .insert(problems)
      .values({
        title: `[인시던트 전환] ${error.title}`,
        description: error.content,
        status: "조사중",
        priority: error.priority,
        category: "인시던트 전환",
        relatedIncidentIds: JSON.stringify([errorId]),
        relatedAssetIds: null,
        assignedTo: userId,
        assignedToUsername: username,
        createdBy: userId,
        createdByUsername: username,
        createdAt: now,
        updatedAt: now,
      } as any)
      .returning();

    return problem;
  }

  // Known Error operations
  async createKnownError(knownErrorData: InsertKnownError): Promise<KnownError> {
    const now = Math.floor(Date.now() / 1000);
    
    const [knownError] = await db
      .insert(knownErrors)
      .values({
        ...knownErrorData,
        createdAt: now,
        updatedAt: now,
      } as any)
      .returning();
    return knownError;
  }

  async getKnownErrors(options: {
    problemId?: number;
    status?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ knownErrors: KnownError[]; total: number }> {
    const { problemId, status, limit = 50, offset = 0 } = options;

    let conditions: any[] = [];

    if (problemId) {
      conditions.push(eq(knownErrors.problemId, problemId));
    }
    if (status) {
      conditions.push(eq(knownErrors.status, status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(knownErrors).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(knownErrors.createdAt))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(knownErrors).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      knownErrors: results,
      total: countResult?.count || 0,
    };
  }

  async getKnownError(id: number): Promise<KnownError | undefined> {
    const [knownError] = await db
      .select()
      .from(knownErrors)
      .where(eq(knownErrors.id, id));
    return knownError;
  }

  async updateKnownError(id: number, updates: UpdateKnownError): Promise<KnownError | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(knownErrors)
      .set({
        ...updates,
        updatedAt: now,
      })
      .where(eq(knownErrors.id, id))
      .returning();
    return updated;
  }

  async deleteKnownError(id: number): Promise<boolean> {
    await db
      .delete(knownErrors)
      .where(eq(knownErrors.id, id));
    return true;
  }

  // AI Solution operations
  async createAiSolution(solutionData: InsertAiSolution): Promise<AiSolution> {
    const now = Math.floor(Date.now() / 1000);
    
    const [solution] = await db
      .insert(aiSolutions)
      .values({
        ...solutionData,
        createdAt: now,
      } as any)
      .returning();
    return solution;
  }

  async getAiSolutions(options: {
    errorId?: number;
    problemId?: number;
    limit?: number;
  } = {}): Promise<AiSolution[]> {
    const { errorId, problemId, limit = 10 } = options;

    let conditions: any[] = [];

    if (errorId) {
      conditions.push(eq(aiSolutions.errorId, errorId));
    }
    if (problemId) {
      conditions.push(eq(aiSolutions.problemId, problemId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(aiSolutions).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const solutions = await query
      .orderBy(desc(aiSolutions.createdAt))
      .limit(limit);

    return solutions;
  }

  async getAiSolution(id: number): Promise<AiSolution | undefined> {
    const [solution] = await db
      .select()
      .from(aiSolutions)
      .where(eq(aiSolutions.id, id));
    return solution;
  }

  async updateAiSolution(id: number, updates: UpdateAiSolution): Promise<AiSolution | undefined> {
    const [updated] = await db
      .update(aiSolutions)
      .set(updates)
      .where(eq(aiSolutions.id, id))
      .returning();
    return updated;
  }

  async provideSolutionFeedback(id: number, feedback: string, comment?: string): Promise<AiSolution | undefined> {
    const [updated] = await db
      .update(aiSolutions)
      .set({
        feedback,
        feedbackComment: comment || null,
      })
      .where(eq(aiSolutions.id, id))
      .returning();
    return updated;
  }

  // Webhook operations
  async createWebhook(webhookData: InsertWebhook): Promise<Webhook> {
    const now = Math.floor(Date.now() / 1000);
    
    const [webhook] = await db
      .insert(webhooks)
      .values({
        ...webhookData,
        createdAt: now,
        updatedAt: now,
      } as any)
      .returning();
    return webhook;
  }

  async getWebhooks(options: {
    status?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ webhooks: Webhook[]; total: number }> {
    const { status, limit = 50, offset = 0 } = options;

    let conditions: any[] = [];

    if (status) {
      conditions.push(eq(webhooks.status, status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(webhooks).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(webhooks.createdAt))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(webhooks).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      webhooks: results,
      total: countResult?.count || 0,
    };
  }

  async getWebhook(id: number): Promise<Webhook | undefined> {
    const [webhook] = await db
      .select()
      .from(webhooks)
      .where(eq(webhooks.id, id));
    return webhook;
  }

  async updateWebhook(id: number, updates: UpdateWebhook): Promise<Webhook | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(webhooks)
      .set({
        ...updates,
        updatedAt: now,
      })
      .where(eq(webhooks.id, id))
      .returning();
    return updated;
  }

  async deleteWebhook(id: number): Promise<boolean> {
    await db
      .delete(webhooks)
      .where(eq(webhooks.id, id));
    return true;
  }

  async updateWebhookLastTriggered(id: number): Promise<Webhook | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(webhooks)
      .set({
        lastTriggered: now,
      })
      .where(eq(webhooks.id, id))
      .returning();
    return updated;
  }

  // External Integration operations
  async createExternalIntegration(integrationData: InsertExternalIntegration): Promise<ExternalIntegration> {
    const now = Math.floor(Date.now() / 1000);
    
    const [integration] = await db
      .insert(externalIntegrations)
      .values({
        ...integrationData,
        createdAt: now,
        updatedAt: now,
      } as any)
      .returning();
    return integration;
  }

  async getExternalIntegrations(options: {
    type?: string;
    status?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ integrations: ExternalIntegration[]; total: number }> {
    const { type, status, limit = 50, offset = 0 } = options;

    let conditions: any[] = [];

    if (type) {
      conditions.push(eq(externalIntegrations.type, type));
    }
    if (status) {
      conditions.push(eq(externalIntegrations.status, status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    let query = db.select().from(externalIntegrations).$dynamic();
    if (whereClause) {
      query = query.where(whereClause);
    }

    const results = await query
      .orderBy(desc(externalIntegrations.createdAt))
      .limit(limit)
      .offset(offset);

    let countQuery = db.select({ count: count() }).from(externalIntegrations).$dynamic();
    if (whereClause) {
      countQuery = countQuery.where(whereClause);
    }
    const [countResult] = await countQuery;

    return {
      integrations: results,
      total: countResult?.count || 0,
    };
  }

  async getExternalIntegration(id: number): Promise<ExternalIntegration | undefined> {
    const [integration] = await db
      .select()
      .from(externalIntegrations)
      .where(eq(externalIntegrations.id, id));
    return integration;
  }

  async updateExternalIntegration(id: number, updates: UpdateExternalIntegration): Promise<ExternalIntegration | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(externalIntegrations)
      .set({
        ...updates,
        updatedAt: now,
      })
      .where(eq(externalIntegrations.id, id))
      .returning();
    return updated;
  }

  async deleteExternalIntegration(id: number): Promise<boolean> {
    await db
      .delete(externalIntegrations)
      .where(eq(externalIntegrations.id, id));
    return true;
  }

  async updateIntegrationLastSync(id: number): Promise<ExternalIntegration | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(externalIntegrations)
      .set({
        lastSyncAt: now,
      })
      .where(eq(externalIntegrations.id, id))
      .returning();
    return updated;
  }

  async getSetting(key: string): Promise<string[] | null> {
    const [setting] = await db
      .select()
      .from(settings)
      .where(eq(settings.key, key));
    
    if (!setting) {
      return null;
    }
    
    try {
      return JSON.parse(setting.value);
    } catch (e) {
      return null;
    }
  }

  async updateSetting(key: string, value: string[]): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    
    await db
      .insert(settings)
      .values({
        key,
        value: JSON.stringify(value),
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: settings.key,
        set: {
          value: JSON.stringify(value),
          updatedAt: now,
        },
      });
  }

  async createAiModel(model: InsertAiModel): Promise<AiModel> {
    const now = Math.floor(Date.now() / 1000);
    
    const [created] = await db
      .insert(aiModels)
      .values({
        ...model,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    
    return created;
  }

  async getAiModels(options?: {
    type?: string;
    enabled?: boolean;
    status?: string;
  }): Promise<AiModel[]> {
    const conditions = [];
    
    if (options?.type) {
      conditions.push(eq(aiModels.type, options.type));
    }
    
    if (options?.enabled !== undefined) {
      conditions.push(eq(aiModels.enabled, options.enabled ? 1 : 0));
    }
    
    if (options?.status) {
      conditions.push(eq(aiModels.status, options.status));
    }
    
    if (conditions.length === 0) {
      return db.select().from(aiModels).orderBy(desc(aiModels.createdAt));
    }
    
    return db
      .select()
      .from(aiModels)
      .where(and(...conditions))
      .orderBy(desc(aiModels.createdAt));
  }

  async getAiModel(id: number): Promise<AiModel | undefined> {
    const [model] = await db
      .select()
      .from(aiModels)
      .where(eq(aiModels.id, id));
    
    return model;
  }

  async getEnabledModelByType(type: string): Promise<AiModel | undefined> {
    const [model] = await db
      .select()
      .from(aiModels)
      .where(and(
        eq(aiModels.type, type),
        eq(aiModels.enabled, 1),
        eq(aiModels.status, 'compatible')
      ))
      .orderBy(desc(aiModels.createdAt))
      .limit(1);
    
    return model;
  }

  async updateAiModel(id: number, updates: UpdateAiModel): Promise<AiModel | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(aiModels)
      .set({
        ...updates,
        updatedAt: now,
      })
      .where(eq(aiModels.id, id))
      .returning();
    
    return updated;
  }

  async deleteAiModel(id: number): Promise<boolean> {
    await db
      .delete(aiModels)
      .where(eq(aiModels.id, id));
    
    return true;
  }

  // ==================== SLA Policy operations ====================
  
  async createSlaPolicy(policy: InsertSlaPolicy): Promise<SlaPolicy> {
    const now = Math.floor(Date.now() / 1000);
    
    const [created] = await db
      .insert(slaPolicies)
      .values({
        ...policy,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    
    return created;
  }

  async getAllSlaPolicies(): Promise<SlaPolicy[]> {
    return db
      .select()
      .from(slaPolicies)
      .orderBy(desc(slaPolicies.createdAt));
  }

  async getSlaPolicyById(id: number): Promise<SlaPolicy | undefined> {
    const [policy] = await db
      .select()
      .from(slaPolicies)
      .where(eq(slaPolicies.id, id));
    
    return policy;
  }

  async updateSlaPolicy(id: number, updates: UpdateSlaPolicy): Promise<SlaPolicy | undefined> {
    const now = Math.floor(Date.now() / 1000);
    
    const [updated] = await db
      .update(slaPolicies)
      .set({
        ...updates,
        updatedAt: now,
      })
      .where(eq(slaPolicies.id, id))
      .returning();
    
    return updated;
  }

  async deleteSlaPolicy(id: number): Promise<boolean> {
    try {
      await db.delete(slaPolicies).where(eq(slaPolicies.id, id));
      return true;
    } catch (error) {
      return false;
    }
  }

  // ==================== SLA Event operations ====================
  
  async createSlaEvent(event: InsertSlaEvent): Promise<SlaEvent> {
    const now = Math.floor(Date.now() / 1000);
    
    const [created] = await db
      .insert(slaEvents)
      .values({
        ...event,
        createdAt: now,
      })
      .returning();
    
    return created;
  }

  async getSlaEventsByErrorId(errorId: number): Promise<SlaEvent[]> {
    return db
      .select()
      .from(slaEvents)
      .where(eq(slaEvents.errorId, errorId))
      .orderBy(desc(slaEvents.eventTime));
  }

  // ==================== SLA Breach operations ====================
  
  async createSlaBreach(breach: InsertSlaBreach): Promise<SlaBreach> {
    const now = Math.floor(Date.now() / 1000);
    
    const [created] = await db
      .insert(slaBreaches)
      .values({
        ...breach,
        createdAt: now,
      })
      .returning();
    
    return created;
  }

  async getAllSlaBreaches(): Promise<SlaBreach[]> {
    return db
      .select()
      .from(slaBreaches)
      .orderBy(desc(slaBreaches.createdAt));
  }

  async getSlaBreachesByErrorId(errorId: number): Promise<SlaBreach[]> {
    return db
      .select()
      .from(slaBreaches)
      .where(eq(slaBreaches.errorId, errorId))
      .orderBy(desc(slaBreaches.createdAt));
  }

  // ==================== SLA Statistics ====================
  
  async getSlaStatistics(period: string, department?: string): Promise<any> {
    const now = Date.now();
    let startDate = now;

    // 기간별 시작 날짜 계산
    switch (period) {
      case 'daily':
        startDate = now - (24 * 60 * 60 * 1000);
        break;
      case 'weekly':
        startDate = now - (7 * 24 * 60 * 60 * 1000);
        break;
      case 'monthly':
        startDate = now - (30 * 24 * 60 * 60 * 1000);
        break;
      case 'quarterly':
        startDate = now - (90 * 24 * 60 * 60 * 1000);
        break;
      default:
        startDate = now - (7 * 24 * 60 * 60 * 1000);
    }

    // 기본 조건
    const conditions = [gte(errors.createdAt, startDate)];
    
    if (department) {
      conditions.push(eq(errors.system, department));
    }

    // 전체 오류 수
    const [totalResult] = await db
      .select({ count: count() })
      .from(errors)
      .where(and(...conditions));

    const total = totalResult?.count || 0;

    // SLA 응답 달성/위반 통계
    const [responseMetResult] = await db
      .select({ count: count() })
      .from(errors)
      .where(and(
        ...conditions,
        eq(errors.slaResponseStatus, 'met')
      ));

    const [responseBreachedResult] = await db
      .select({ count: count() })
      .from(errors)
      .where(and(
        ...conditions,
        eq(errors.slaResponseStatus, 'breached')
      ));

    // SLA 해결 달성/위반 통계
    const [resolutionMetResult] = await db
      .select({ count: count() })
      .from(errors)
      .where(and(
        ...conditions,
        eq(errors.slaResolutionStatus, 'met')
      ));

    const [resolutionBreachedResult] = await db
      .select({ count: count() })
      .from(errors)
      .where(and(
        ...conditions,
        eq(errors.slaResolutionStatus, 'breached')
      ));

    const responseMet = responseMetResult?.count || 0;
    const responseBreached = responseBreachedResult?.count || 0;
    const resolutionMet = resolutionMetResult?.count || 0;
    const resolutionBreached = resolutionBreachedResult?.count || 0;

    // 우선순위별 통계
    const priorityStats = await db
      .select({
        priority: errors.priority,
        total: count(),
      })
      .from(errors)
      .where(and(...conditions))
      .groupBy(errors.priority);

    return {
      period,
      department,
      total,
      response: {
        met: responseMet,
        breached: responseBreached,
        rate: total > 0 ? ((responseMet / total) * 100).toFixed(2) : '0.00',
      },
      resolution: {
        met: resolutionMet,
        breached: resolutionBreached,
        rate: total > 0 ? ((resolutionMet / total) * 100).toFixed(2) : '0.00',
      },
      byPriority: priorityStats,
    };
  }

  // ==================== Holiday operations ====================
  
  async createHoliday(holiday: InsertHoliday): Promise<Holiday> {
    const now = Math.floor(Date.now() / 1000);
    
    const [created] = await db
      .insert(holidays)
      .values({
        ...holiday,
        createdAt: now,
      })
      .returning();
    
    return created;
  }

  async getAllHolidays(): Promise<Holiday[]> {
    return db
      .select()
      .from(holidays)
      .orderBy(holidays.date);
  }

  async getHoliday(id: number): Promise<Holiday | undefined> {
    const [holiday] = await db
      .select()
      .from(holidays)
      .where(eq(holidays.id, id));
    
    return holiday;
  }

  async deleteHoliday(id: number): Promise<boolean> {
    try {
      await db.delete(holidays).where(eq(holidays.id, id));
      return true;
    } catch (error) {
      return false;
    }
  }

  // Announcement operations
  async createAnnouncement(
    announcement: InsertAnnouncement & Pick<
      Announcement,
      "createdBy" | "createdByUsername" | "createdAt" | "updatedAt"
    >,
  ): Promise<Announcement> {
    const [newAnnouncement] = await db
      .insert(announcements)
      .values(announcement)
      .returning();
    return newAnnouncement;
  }

  async getAnnouncements(options?: {
    includeInactive?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ announcements: Announcement[]; total: number }> {
    const limit = options?.limit || 50;
    const offset = options?.offset || 0;
    const now = Math.floor(Date.now() / 1000);

    let conditions = [];
    
    if (!options?.includeInactive) {
      // 활성 공지사항만: isActive = 1 and (endDate is null or endDate > now)
      conditions.push(eq(announcements.isActive, 1));
      conditions.push(
        or(
          isNull(announcements.endDate),
          gte(announcements.endDate, now)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // 데이터 조회와 카운트를 병렬로 실행하여 성능 개선
    const [items, [{ total }]] = await Promise.all([
      db
        .select()
        .from(announcements)
        .where(whereClause)
        .orderBy(desc(announcements.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(announcements)
        .where(whereClause)
    ]);

    return {
      announcements: items,
      total: Number(total),
    };
  }

  async getActiveAnnouncements(limit?: number): Promise<Announcement[]> {
    const now = Math.floor(Date.now() / 1000);
    const maxLimit = limit || 3;

    const items = await db
      .select()
      .from(announcements)
      .where(
        and(
          eq(announcements.isActive, 1),
          or(
            isNull(announcements.endDate),
            gte(announcements.endDate, now)
          )
        )
      )
      .orderBy(desc(announcements.createdAt))
      .limit(maxLimit);

    return items;
  }

  async getAnnouncement(id: number): Promise<Announcement | undefined> {
    const [announcement] = await db
      .select()
      .from(announcements)
      .where(eq(announcements.id, id));
    return announcement;
  }

  async updateAnnouncement(id: number, updates: UpdateAnnouncement): Promise<Announcement | undefined> {
    const now = Math.floor(Date.now() / 1000);
    const [updated] = await db
      .update(announcements)
      .set({
        ...updates,
        updatedAt: now,
      })
      .where(eq(announcements.id, id))
      .returning();
    return updated;
  }

  async deleteAnnouncement(id: number): Promise<boolean> {
    try {
      await db.delete(announcements).where(eq(announcements.id, id));
      return true;
    } catch (error) {
      return false;
    }
  }
}

export const storage = new DatabaseStorage();
