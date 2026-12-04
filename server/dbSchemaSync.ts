/**
 * 데이터베이스 스키마 자동 동기화
 * 애플리케이션 시작 시 누락된 컬럼과 인덱스를 자동으로 추가합니다.
 */

import { db } from "./db";
import { sql } from "drizzle-orm";

interface ColumnCheck {
  exists: boolean;
}

interface IndexCheck {
  exists: boolean;
}

/**
 * 컬럼 존재 여부 확인
 */
async function checkColumn(tableName: string, columnName: string): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = ${tableName} AND column_name = ${columnName}
      ) as exists
    `) as unknown as ColumnCheck[];
    return result[0]?.exists || false;
  } catch (error) {
    console.error(`컬럼 확인 오류 (${tableName}.${columnName}):`, error);
    return false;
  }
}

/**
 * 인덱스 존재 여부 확인
 */
async function checkIndex(indexName: string): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE indexname = ${indexName}
      ) as exists
    `) as unknown as IndexCheck[];
    return result[0]?.exists || false;
  } catch (error) {
    console.error(`인덱스 확인 오류 (${indexName}):`, error);
    return false;
  }
}

/**
 * 컬럼 추가
 */
async function addColumn(tableName: string, columnName: string, columnDef: string): Promise<void> {
  try {
    await db.execute(sql.raw(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`));
    console.log(`✓ 컬럼 추가: ${tableName}.${columnName}`);
  } catch (error) {
    console.error(`컬럼 추가 오류 (${tableName}.${columnName}):`, error);
    throw error;
  }
}

/**
 * 인덱스 추가
 */
async function addIndex(indexName: string, tableName: string, columns: string): Promise<void> {
  try {
    await db.execute(sql.raw(`CREATE INDEX ${indexName} ON ${tableName}(${columns})`));
    console.log(`✓ 인덱스 추가: ${indexName}`);
  } catch (error) {
    console.error(`인덱스 추가 오류 (${indexName}):`, error);
    throw error;
  }
}

/**
 * 테이블 존재 여부 확인
 */
async function checkTable(tableName: string): Promise<boolean> {
  try {
    const result = await db.execute(sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = ${tableName}
      ) as exists
    `) as unknown as ColumnCheck[];
    return result[0]?.exists || false;
  } catch (error) {
    console.error(`테이블 확인 오류 (${tableName}):`, error);
    return false;
  }
}

/**
 * Announcements 테이블 생성
 */
async function createAnnouncementsTable(): Promise<void> {
  console.log("Announcements 테이블 확인 중...");
  
  const exists = await checkTable('announcements');
  if (!exists) {
    console.log("Announcements 테이블 생성 중...");
    await db.execute(sql`
      CREATE TABLE announcements (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_by_username TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        end_date INTEGER,
        is_active INTEGER DEFAULT 1,
        updated_at INTEGER
      )
    `);
    console.log("✓ Announcements 테이블 생성 완료");
    
    // 인덱스 생성
    await db.execute(sql`CREATE INDEX idx_announcements_is_active ON announcements(is_active)`);
    await db.execute(sql`CREATE INDEX idx_announcements_created_at ON announcements(created_at)`);
    await db.execute(sql`CREATE INDEX idx_announcements_end_date ON announcements(end_date)`);
    console.log("✓ Announcements 인덱스 생성 완료");
  } else {
    console.log("✓ Announcements 테이블 이미 존재함");
  }
}

/**
 * System Settings 테이블 생성
 */
async function createSystemSettingsTable(): Promise<void> {
  console.log("System Settings 테이블 확인 중...");
  
  const exists = await checkTable('system_settings');
  if (!exists) {
    console.log("System Settings 테이블 생성 중...");
    await db.execute(sql`
      CREATE TABLE system_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        description TEXT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      )
    `);
    console.log("✓ System Settings 테이블 생성 완료");
    
    // 인덱스 생성
    await db.execute(sql`CREATE INDEX idx_system_settings_key ON system_settings(key)`);
    console.log("✓ System Settings 인덱스 생성 완료");
  } else {
    console.log("✓ System Settings 테이블 이미 존재함");
    
    // 기존 테이블이 있는 경우 created_at, updated_at 컬럼을 BIGINT로 변경
    try {
      await db.execute(sql`ALTER TABLE system_settings ALTER COLUMN created_at TYPE BIGINT`);
      await db.execute(sql`ALTER TABLE system_settings ALTER COLUMN updated_at TYPE BIGINT`);
      console.log("✓ System Settings 컬럼 타입 변경 (INTEGER → BIGINT)");
    } catch (error: any) {
      // 이미 BIGINT인 경우 무시
      if (!error.message?.includes('already exists') && !error.message?.includes('cannot be cast')) {
        console.log("System Settings 컬럼 타입 변경 스킵 (이미 BIGINT)");
      }
    }
  }
}

/**
 * Desk Users 테이블 생성
 */
async function createDeskUsersTable(): Promise<void> {
  console.log("Desk Users 테이블 확인 중...");
  
  const exists = await checkTable('desk_users');
  if (!exists) {
    console.log("Desk Users 테이블 생성 중...");
    await db.execute(sql`
      CREATE TABLE desk_users (
        id SERIAL PRIMARY KEY,
        reporter_name TEXT NOT NULL,
        employee_id TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      )
    `);
    console.log("✓ Desk Users 테이블 생성 완료");
    
    // 인덱스 생성
    await db.execute(sql`CREATE INDEX idx_desk_users_employee_id ON desk_users(employee_id)`);
    await db.execute(sql`CREATE INDEX idx_desk_users_reporter_name ON desk_users(reporter_name)`);
    console.log("✓ Desk Users 인덱스 생성 완료");
  } else {
    console.log("✓ Desk Users 테이블 이미 존재함");
  }
}

/**
 * SLA 관련 컬럼 동기화
 */
async function syncSlaColumns(): Promise<void> {
  console.log("SLA 컬럼 동기화 시작...");
  
  const slaColumns = [
    { name: 'first_response_at', def: 'INTEGER' },
    { name: 'sla_response_status', def: "TEXT DEFAULT 'pending'" },
    { name: 'sla_resolution_status', def: "TEXT DEFAULT 'pending'" },
    { name: 'sla_response_due', def: 'INTEGER' },
    { name: 'sla_resolution_due', def: 'INTEGER' },
    { name: 'sla_paused_at', def: 'INTEGER' },
    { name: 'sla_pause_reason', def: 'TEXT' },
    { name: 'sla_total_paused_time', def: 'INTEGER DEFAULT 0' },
  ];

  for (const col of slaColumns) {
    const exists = await checkColumn('errors', col.name);
    if (!exists) {
      await addColumn('errors', col.name, col.def);
    }
  }
}

/**
 * SLA 관련 인덱스 동기화
 */
async function syncSlaIndexes(): Promise<void> {
  console.log("SLA 인덱스 동기화 시작...");
  
  const slaIndexes = [
    { name: 'idx_errors_sla_response_status', table: 'errors', columns: 'sla_response_status' },
    { name: 'idx_errors_sla_resolution_status', table: 'errors', columns: 'sla_resolution_status' },
    { name: 'idx_errors_sla_response_due', table: 'errors', columns: 'sla_response_due' },
    { name: 'idx_errors_sla_resolution_due', table: 'errors', columns: 'sla_resolution_due' },
    { name: 'idx_errors_priority_sla_response', table: 'errors', columns: 'priority, sla_response_status' },
    { name: 'idx_errors_priority_sla_resolution', table: 'errors', columns: 'priority, sla_resolution_status' },
  ];

  for (const idx of slaIndexes) {
    const exists = await checkIndex(idx.name);
    if (!exists) {
      await addIndex(idx.name, idx.table, idx.columns);
    }
  }
}

/**
 * Reporter 관련 컬럼 동기화 (신고자명, 사번)
 */
async function syncReporterColumns(): Promise<void> {
  console.log("Reporter 컬럼 동기화 시작...");
  
  const reporterColumns = [
    { name: 'reporter_name', def: 'TEXT' },
    { name: 'employee_id', def: 'TEXT' },
  ];

  for (const col of reporterColumns) {
    const exists = await checkColumn('errors', col.name);
    if (!exists) {
      await addColumn('errors', col.name, col.def);
    }
  }
}

/**
 * 기본 테이블 존재 여부 확인
 * errors, users 테이블이 없으면 db:push가 실패한 것으로 간주
 */
async function checkRequiredTables(): Promise<boolean> {
  try {
    const errorsExists = await checkTable('errors');
    const usersExists = await checkTable('users');
    const sessionsExists = await checkTable('sessions');
    
    if (!errorsExists || !usersExists || !sessionsExists) {
      console.error("❌ 기본 테이블이 존재하지 않습니다:");
      if (!errorsExists) console.error("  - errors 테이블 없음");
      if (!usersExists) console.error("  - users 테이블 없음");
      if (!sessionsExists) console.error("  - sessions 테이블 없음");
      console.error("");
      console.error("💡 해결 방법:");
      console.error("  1. docker-entrypoint.sh에서 'npm run db:push --force'가 성공했는지 확인하세요");
      console.error("  2. drizzle.config.ts와 DATABASE_URL이 올바른지 확인하세요");
      console.error("  3. 컨테이너를 재시작하세요: docker compose restart app");
      return false;
    }
    
    console.log("✓ 기본 테이블 확인 완료 (errors, users, sessions)");
    return true;
  } catch (error) {
    console.error("기본 테이블 확인 중 오류:", error);
    return false;
  }
}

/**
 * 데이터베이스 스키마 자동 동기화
 * 모든 누락된 컬럼과 인덱스를 자동으로 추가합니다.
 */
export async function syncDatabaseSchema(): Promise<void> {
  try {
    console.log("\n========================================");
    console.log("데이터베이스 스키마 동기화 시작");
    console.log("========================================\n");

    // 🔍 기본 테이블 존재 확인 (중요!)
    const hasRequiredTables = await checkRequiredTables();
    if (!hasRequiredTables) {
      console.error("⚠️  스키마 동기화 중단: 기본 테이블이 없습니다");
      console.error("   서버는 제한된 기능으로 시작됩니다\n");
      return; // 오류를 throw하지 않고 graceful하게 종료
    }

    console.log("");

    // Announcements 테이블 생성
    await createAnnouncementsTable();

    // System Settings 테이블 생성
    await createSystemSettingsTable();

    // Desk Users 테이블 생성
    await createDeskUsersTable();

    // SLA 컬럼 동기화
    await syncSlaColumns();
    
    // SLA 인덱스 동기화
    await syncSlaIndexes();

    // Reporter 컬럼 동기화 (신고자명, 사번)
    await syncReporterColumns();

    console.log("\n========================================");
    console.log("✓ 데이터베이스 스키마 동기화 완료");
    console.log("========================================\n");
  } catch (error) {
    console.error("\n========================================");
    console.error("✗ 데이터베이스 스키마 동기화 실패");
    console.error("========================================\n");
    console.error("오류:", error);
    // graceful degradation: 오류를 throw하지 않음
    console.error("⚠️  서버는 제한된 기능으로 계속 시작됩니다\n");
  }
}
