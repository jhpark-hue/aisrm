import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db } from './db';
import { systemSettings } from '@shared/schema';
import { eq } from 'drizzle-orm';

/**
 * AI-SRM 라이선스 관리 모듈 (폐쇄망 환경 최적화)
 * 
 * 이 모듈은 제품 라이선스 키를 생성하고 검증합니다.
 * SESSION_SECRET을 사용하여 암호화된 라이선스 키를 생성합니다.
 * 
 * 라이선스 미적용 시 15일 평가판 모드로 운영됩니다.
 * 
 * 폐쇄망 환경 지원:
 * - 다중 fallback: 파일 시스템 → 환경 변수 → 데이터베이스
 * - 서버 날짜 변경 감지 (time jump detection)
 * - 오프라인 운영 최적화
 */

/**
 * 안전한 날짜 포맷 함수 (Docker 환경 호환)
 * Docker 환경에서 한글 로케일이 없을 수 있으므로 fallback 처리
 */
export function formatDate(date: Date | undefined | null, locale: string = 'ko-KR'): string {
  if (!date) return 'N/A';
  try {
    return date.toLocaleDateString(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  } catch {
    // 로케일이 없으면 기본 형식 사용
    try {
      return date.toLocaleDateString();
    } catch {
      // 완전 fallback: ISO 형식
      return date.toISOString().split('T')[0];
    }
  }
}

const INSTALL_DATE_FILE = path.join(process.cwd(), '.install_date');
const LAST_CHECK_FILE = path.join('/tmp', '.aisrm_last_check');
const TRIAL_PERIOD_DAYS = 15;
const MAX_TIME_JUMP_HOURS = 24; // 24시간 이상 시간 점프 시 경고

/**
 * Replit 환경 감지
 * Replit 환경에서는 무제한 라이선스로 자동 설정됩니다.
 */
function isReplitEnvironment(): boolean {
  return !!(
    process.env.REPL_SLUG || 
    process.env.REPL_OWNER || 
    process.env.REPLIT_DB_URL ||
    process.env.REPLIT === '1'
  );
}

interface LicenseData {
  productName: string;
  productVersion: string;
  issuedAt: number;
  expiresAt: number | null; // null = 무한 기간
  months: number; // 0 = 무한
  licenseType: 'trial' | 'standard' | 'enterprise' | 'unlimited';
  customerId?: string;
  customerName?: string;
}

interface ValidatedLicense {
  valid: boolean;
  data?: LicenseData;
  error?: string;
  daysRemaining?: number;
  isExpired?: boolean;
  isUnlimited?: boolean;
  trialMode?: boolean;
  trialDaysRemaining?: number;
}

/**
 * 서버 날짜 변경 감지 (Time Jump Detection)
 * 
 * 시간이 backward/forward로 크게 점프한 경우 탐지합니다.
 * 폐쇄망 환경에서 서버 날짜 조작을 방지합니다.
 */
function detectTimeJump(): { hasJump: boolean; message?: string } {
  try {
    const now = Date.now();
    let lastCheck = 0;

    // 1. 파일에서 마지막 검증 시간 읽기
    if (fs.existsSync(LAST_CHECK_FILE)) {
      const content = fs.readFileSync(LAST_CHECK_FILE, 'utf-8').trim();
      lastCheck = parseInt(content, 10);
    }

    if (lastCheck === 0) {
      // 첫 실행
      fs.writeFileSync(LAST_CHECK_FILE, now.toString(), 'utf-8');
      return { hasJump: false };
    }

    const timeDiff = now - lastCheck;
    const hoursDiff = Math.abs(timeDiff) / (1000 * 60 * 60);

    // 2. 시간 점프 감지
    if (timeDiff < 0) {
      // Backward time jump (시간이 과거로)
      console.warn(`⚠️ [라이선스] 서버 시간이 과거로 변경됨 (${hoursDiff.toFixed(2)}시간)`);
      return {
        hasJump: true,
        message: `서버 시간이 과거로 ${hoursDiff.toFixed(2)}시간 변경되었습니다. 시스템 시간 조작이 감지되었습니다.`,
      };
    } else if (hoursDiff > MAX_TIME_JUMP_HOURS) {
      // Forward time jump (시간이 미래로 크게 점프)
      console.warn(`⚠️ [라이선스] 서버 시간이 미래로 ${hoursDiff.toFixed(2)}시간 변경됨`);
      return {
        hasJump: true,
        message: `서버 시간이 ${hoursDiff.toFixed(2)}시간 점프했습니다. 시스템 시간 변경이 감지되었습니다.`,
      };
    }

    // 3. 정상 - 마지막 검증 시간 업데이트
    fs.writeFileSync(LAST_CHECK_FILE, now.toString(), 'utf-8');
    return { hasJump: false };
  } catch (error) {
    console.warn('⚠️ [라이선스] Time jump 감지 파일 접근 실패:', error);
    return { hasJump: false }; // 파일 접근 실패 시 검증 통과 (폐쇄망 호환성)
  }
}

/**
 * 데이터베이스에서 설치일 조회
 */
async function getInstallDateFromDB(): Promise<number | null> {
  try {
    const setting = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'install_date'))
      .limit(1);

    if (setting.length > 0) {
      const installDate = parseInt(setting[0].value, 10);
      if (!isNaN(installDate)) {
        return installDate;
      }
    }
    return null;
  } catch (error) {
    console.warn('⚠️ [라이선스] DB에서 설치일 조회 실패:', error);
    return null;
  }
}

/**
 * 데이터베이스에 설치일 저장
 */
async function saveInstallDateToDB(installDate: number): Promise<void> {
  try {
    const now = Date.now();
    await db
      .insert(systemSettings)
      .values({
        key: 'install_date',
        value: installDate.toString(),
        description: '시스템 최초 설치일 (Unix timestamp)',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: installDate.toString(),
          updatedAt: now,
        },
      });
  } catch (error) {
    console.warn('⚠️ [라이선스] DB에 설치일 저장 실패:', error);
  }
}

/**
 * 설치일 기록 또는 조회 (폐쇄망 환경 최적화)
 * 
 * Fallback 순서:
 * 1. 파일 시스템 (.install_date 파일)
 * 2. 환경 변수 (INSTALL_DATE)
 * 3. 데이터베이스 (system_settings 테이블)
 * 4. 새로 생성 (현재 시간)
 * 
 * 모든 소스에 동기화하여 일관성 유지
 */
async function getOrCreateInstallDate(): Promise<number> {
  let installDate: number | null = null;
  const sources: string[] = [];

  // 1. 파일 시스템에서 읽기 시도
  try {
    if (fs.existsSync(INSTALL_DATE_FILE)) {
      const content = fs.readFileSync(INSTALL_DATE_FILE, 'utf-8').trim();
      const parsed = parseInt(content, 10);
      if (!isNaN(parsed) && parsed > 0) {
        installDate = parsed;
        sources.push('파일');
      }
    }
  } catch (error) {
    console.warn('⚠️ [라이선스] 설치일 파일 읽기 실패:', error);
  }

  // 2. 환경 변수에서 읽기 시도
  if (!installDate && process.env.INSTALL_DATE) {
    const parsed = parseInt(process.env.INSTALL_DATE, 10);
    if (!isNaN(parsed) && parsed > 0) {
      installDate = parsed;
      sources.push('환경변수');
    }
  }

  // 3. 데이터베이스에서 읽기 시도
  if (!installDate) {
    const dbDate = await getInstallDateFromDB();
    if (dbDate) {
      installDate = dbDate;
      sources.push('데이터베이스');
    }
  }

  // 4. 새로 생성 (모든 소스에 없는 경우)
  if (!installDate) {
    installDate = Date.now();
    sources.push('신규생성');
    console.log(`📅 [라이선스] 시스템 설치일 기록: ${formatDate(new Date(installDate))}`);
  }

  // 5. 모든 소스에 동기화 (일관성 유지)
  try {
    // 파일 시스템에 저장
    if (!fs.existsSync(INSTALL_DATE_FILE) || sources[0] !== '파일') {
      fs.writeFileSync(INSTALL_DATE_FILE, installDate.toString(), 'utf-8');
    }
    
    // 데이터베이스에 저장
    if (!sources.includes('데이터베이스')) {
      await saveInstallDateToDB(installDate);
    }
  } catch (error) {
    console.warn('⚠️ [라이선스] 설치일 동기화 실패:', error);
  }

  if (sources.length > 0) {
    console.log(`📋 [라이선스] 설치일 출처: ${sources.join(', ')}`);
  }

  return installDate;
}

/**
 * 평가판 기간 확인 (서버 날짜 변경 감지 포함)
 */
export async function checkTrialPeriod(): Promise<{ 
  isValid: boolean; 
  daysRemaining: number;
  installDate: Date;
  expiryDate: Date;
  timeJumpDetected?: boolean;
  timeJumpMessage?: string;
  isReplitUnlimited?: boolean;
}> {
  // 0. Replit 환경 체크 - 무제한 라이선스
  if (isReplitEnvironment()) {
    const now = Date.now();
    console.log('🎉 [라이선스] Replit 환경 감지 - 무제한 라이선스 적용');
    return {
      isValid: true,
      daysRemaining: 999999, // 무제한
      installDate: new Date(now),
      expiryDate: new Date(now + (999999 * 24 * 60 * 60 * 1000)), // 약 2700년
      timeJumpDetected: false,
      isReplitUnlimited: true,
    };
  }
  
  // 1. Time jump 감지
  const jumpCheck = detectTimeJump();
  
  // 2. 설치일 조회
  const installDateTimestamp = await getOrCreateInstallDate();
  const now = Date.now();
  const daysPassed = Math.floor((now - installDateTimestamp) / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.max(0, TRIAL_PERIOD_DAYS - daysPassed);
  
  // 3. Time jump 감지 시 경고 로그
  if (jumpCheck.hasJump) {
    console.error(`🚨 [라이선스] ${jumpCheck.message}`);
  }
  
  return {
    isValid: daysRemaining > 0 && !jumpCheck.hasJump, // Time jump 감지 시 무효
    daysRemaining: jumpCheck.hasJump ? 0 : daysRemaining,
    installDate: new Date(installDateTimestamp),
    expiryDate: new Date(installDateTimestamp + (TRIAL_PERIOD_DAYS * 24 * 60 * 60 * 1000)),
    timeJumpDetected: jumpCheck.hasJump,
    timeJumpMessage: jumpCheck.message,
    isReplitUnlimited: false,
  };
}

/**
 * 라이선스 키 생성
 * @param months 라이선스 기간 (월 단위, 0 = 무한)
 * @param licenseType 라이선스 타입
 * @param customerInfo 고객 정보 (선택사항)
 * @returns 암호화된 라이선스 키
 */
export function generateLicenseKey(
  months: number = 12,
  licenseType: 'trial' | 'standard' | 'enterprise' | 'unlimited' = 'standard',
  customerInfo?: { id?: string; name?: string }
): string {
  const sessionSecret = process.env.SESSION_SECRET;
  
  if (!sessionSecret) {
    throw new Error('SESSION_SECRET이 설정되지 않았습니다.');
  }

  if (months < 0) {
    throw new Error('기간은 0 이상이어야 합니다 (0 = 무한).');
  }

  const issuedAt = Date.now();
  let expiresAt: number | null = null;

  // 0이면 무한 기간
  if (months > 0) {
    expiresAt = issuedAt + (months * 30 * 24 * 60 * 60 * 1000); // 월 -> 밀리초
  }

  const licenseData: LicenseData = {
    productName: 'AI-SRM',
    productVersion: '1.0',
    issuedAt,
    expiresAt,
    months,
    licenseType,
    customerId: customerInfo?.id,
    customerName: customerInfo?.name,
  };

  // JSON으로 직렬화
  const payload = JSON.stringify(licenseData);

  // HMAC 서명 생성
  const signature = crypto
    .createHmac('sha256', sessionSecret)
    .update(payload)
    .digest('hex');

  // Base64 인코딩 (URL-safe)
  const encodedPayload = Buffer.from(payload).toString('base64url');
  const encodedSignature = Buffer.from(signature).toString('base64url');

  // 라이선스 키 형식: AISRM-{payload}.{signature}
  const licenseKey = `AISRM-${encodedPayload}.${encodedSignature}`;

  return licenseKey;
}

/**
 * 라이선스 키 검증
 * @param licenseKey 검증할 라이선스 키
 * @returns 검증 결과 및 라이선스 정보
 */
export function validateLicenseKey(licenseKey: string): ValidatedLicense {
  try {
    const sessionSecret = process.env.SESSION_SECRET;
    
    if (!sessionSecret) {
      return {
        valid: false,
        error: 'SESSION_SECRET이 설정되지 않았습니다.',
      };
    }

    // 형식 확인
    if (!licenseKey.startsWith('AISRM-')) {
      return {
        valid: false,
        error: '올바르지 않은 라이선스 키 형식입니다.',
      };
    }

    // AISRM- 접두사 제거
    const keyPart = licenseKey.substring(6);
    const [encodedPayload, encodedSignature] = keyPart.split('.');

    if (!encodedPayload || !encodedSignature) {
      return {
        valid: false,
        error: '라이선스 키가 손상되었습니다.',
      };
    }

    // Base64 디코딩
    const payload = Buffer.from(encodedPayload, 'base64url').toString('utf-8');
    const providedSignature = Buffer.from(encodedSignature, 'base64url').toString('utf-8');

    // 서명 검증 (타이밍 공격 방지)
    const expectedSignature = crypto
      .createHmac('sha256', sessionSecret)
      .update(payload)
      .digest('hex');

    const providedBuffer = Buffer.from(providedSignature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (!crypto.timingSafeEqual(providedBuffer, expectedBuffer)) {
      return {
        valid: false,
        error: '라이선스 키 서명이 유효하지 않습니다.',
      };
    }

    // 라이선스 데이터 파싱
    const licenseData: LicenseData = JSON.parse(payload);

    // 제품 확인
    if (licenseData.productName !== 'AI-SRM') {
      return {
        valid: false,
        error: '이 라이선스는 다른 제품용입니다.',
      };
    }

    // 만료일 확인
    const now = Date.now();
    const isUnlimited = licenseData.expiresAt === null || licenseData.months === 0;
    const isExpired = !isUnlimited && licenseData.expiresAt! < now;

    let daysRemaining: number | undefined;
    if (!isUnlimited && licenseData.expiresAt) {
      daysRemaining = Math.floor((licenseData.expiresAt - now) / (24 * 60 * 60 * 1000));
    }

    return {
      valid: !isExpired,
      data: licenseData,
      isExpired,
      isUnlimited,
      daysRemaining,
      error: isExpired ? '라이선스가 만료되었습니다.' : undefined,
    };
  } catch (error) {
    return {
      valid: false,
      error: `라이선스 검증 중 오류 발생: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * 라이선스 정보 출력 (사람이 읽을 수 있는 형태)
 * @param licenseKey 라이선스 키
 * @returns 라이선스 정보 문자열
 */
export function getLicenseInfo(licenseKey: string): string {
  const result = validateLicenseKey(licenseKey);

  if (!result.valid || !result.data) {
    return `❌ 유효하지 않은 라이선스: ${result.error}`;
  }

  const { data, isUnlimited, daysRemaining } = result;
  const issuedDate = formatDate(new Date(data.issuedAt));
  const expiresDate = data.expiresAt ? formatDate(new Date(data.expiresAt)) : '무제한';

  let info = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        AI-SRM 라이선스 정보
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

제품명:        ${data.productName}
제품 버전:     ${data.productVersion}
라이선스 타입: ${data.licenseType.toUpperCase()}

발급일:        ${issuedDate}
만료일:        ${expiresDate}
기간:          ${isUnlimited ? '무제한' : `${data.months}개월`}
`;

  if (data.customerId || data.customerName) {
    info += `
고객 정보:
  - ID:   ${data.customerId || 'N/A'}
  - 이름: ${data.customerName || 'N/A'}
`;
  }

  if (isUnlimited) {
    info += `\n✅ 상태: 유효 (무제한 라이선스)\n`;
  } else if (daysRemaining !== undefined) {
    if (daysRemaining > 30) {
      info += `\n✅ 상태: 유효 (${daysRemaining}일 남음)\n`;
    } else if (daysRemaining > 0) {
      info += `\n⚠️  상태: 곧 만료 (${daysRemaining}일 남음)\n`;
    } else {
      info += `\n❌ 상태: 만료됨\n`;
    }
  }

  info += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;

  return info;
}

/**
 * 라이선스 키 파싱 (검증 없이 데이터만 추출)
 * @param licenseKey 라이선스 키
 * @returns 라이선스 데이터 또는 null
 */
export function parseLicenseKey(licenseKey: string): LicenseData | null {
  try {
    if (!licenseKey.startsWith('AISRM-')) {
      return null;
    }

    const keyPart = licenseKey.substring(6);
    const [encodedPayload] = keyPart.split('.');

    if (!encodedPayload) {
      return null;
    }

    const payload = Buffer.from(encodedPayload, 'base64url').toString('utf-8');
    const licenseData: LicenseData = JSON.parse(payload);

    return licenseData;
  } catch {
    return null;
  }
}

/**
 * 라이선스 만료일 연장
 * @param currentLicenseKey 현재 라이선스 키
 * @param additionalMonths 추가할 월 수
 * @returns 새 라이선스 키
 */
export function extendLicense(currentLicenseKey: string, additionalMonths: number): string {
  const result = validateLicenseKey(currentLicenseKey);
  
  if (!result.data) {
    throw new Error('유효하지 않은 라이선스 키입니다.');
  }

  const currentData = result.data;
  
  // 무한 라이선스는 연장 불필요
  if (currentData.months === 0 || currentData.expiresAt === null) {
    return currentLicenseKey;
  }

  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) {
    throw new Error('SESSION_SECRET이 설정되지 않았습니다.');
  }

  const now = Date.now();
  // 만료일이 현재보다 이전이면 현재 시간을 기준으로, 아니면 만료일을 기준으로
  const baseTime = currentData.expiresAt < now ? now : currentData.expiresAt;
  const newExpiresAt = baseTime + (additionalMonths * 30 * 24 * 60 * 60 * 1000);

  const newLicenseData: LicenseData = {
    productName: currentData.productName,
    productVersion: currentData.productVersion,
    issuedAt: now, // 연장 시점을 발급일로
    expiresAt: newExpiresAt,
    months: additionalMonths, // 연장된 개월수만 기록
    licenseType: currentData.licenseType,
    customerId: currentData.customerId,
    customerName: currentData.customerName,
  };

  // JSON으로 직렬화
  const payload = JSON.stringify(newLicenseData);

  // HMAC 서명 생성
  const signature = crypto
    .createHmac('sha256', sessionSecret)
    .update(payload)
    .digest('hex');

  // Base64 인코딩 (URL-safe)
  const encodedPayload = Buffer.from(payload).toString('base64url');
  const encodedSignature = Buffer.from(signature).toString('base64url');

  // 라이선스 키 형식: AISRM-{payload}.{signature}
  return `AISRM-${encodedPayload}.${encodedSignature}`;
}
