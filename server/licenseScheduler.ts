import { validateLicenseKey, checkTrialPeriod, formatDate } from './license';

/**
 * 라이선스 검증 스케줄러
 * 
 * 하루 1회 자정(00:00)에 라이선스를 검증하여 캐싱합니다.
 * 미들웨어는 매 요청마다 검증하지 않고 캐시된 결과를 사용합니다.
 */

let licenseCheckInterval: NodeJS.Timeout | null = null;

export interface LicenseStatus {
  valid: boolean;
  error?: string;
  mode: 'trial' | 'full' | 'expired' | 'restricted' | 'unknown';
  trialMode?: boolean;
  trialDaysRemaining?: number;
  installDate?: Date;
  expiryDate?: Date;
  data?: any;
  isUnlimited?: boolean;
  daysRemaining?: number;
  lastChecked: Date;
}

let cachedLicenseStatus: LicenseStatus = {
  valid: false,
  mode: 'unknown',
  lastChecked: new Date(),
};

/**
 * 라이선스 검증 실행
 */
async function checkLicense(): Promise<LicenseStatus> {
  const licenseKey = process.env.LICENSE_KEY;
  const now = new Date();

  console.log(`[License Scheduler] 라이선스 검증 시작 - ${now.toLocaleString('ko-KR')}`);

  if (!licenseKey) {
    const trial = await checkTrialPeriod();
    
    // Replit 환경 무제한 라이선스
    if (trial.isReplitUnlimited) {
      console.log(`[License Scheduler] 🎉 Replit 환경 - 무제한 라이선스`);
      return {
        valid: true,
        error: 'Replit 환경 - 무제한 라이선스',
        mode: 'full',
        trialMode: false,
        isUnlimited: true,
        lastChecked: now,
      };
    }
    
    // Time jump 감지 시 별도 처리
    if (trial.timeJumpDetected) {
      console.error(`[License Scheduler] 🚨 서버 시간 변경 감지: ${trial.timeJumpMessage}`);
      return {
        valid: false,
        error: `시스템 시간 조작 감지: ${trial.timeJumpMessage}`,
        mode: 'restricted',
        trialMode: true,
        trialDaysRemaining: 0,
        installDate: trial.installDate,
        expiryDate: trial.expiryDate,
        lastChecked: now,
      };
    }
    
    if (!trial.isValid) {
      console.log(`[License Scheduler] ❌ 평가판 기간 만료 (만료일: ${formatDate(trial.expiryDate)})`);
      return {
        valid: false,
        error: '평가판 기간이 만료되었습니다. 라이선스를 적용하세요.',
        mode: 'expired',
        trialMode: true,
        trialDaysRemaining: 0,
        installDate: trial.installDate,
        expiryDate: trial.expiryDate,
        lastChecked: now,
      };
    }
    
    console.log(`[License Scheduler] ✓ 평가판 모드 (${trial.daysRemaining}일 남음)`);
    return {
      valid: true,
      error: `평가판 모드 (${trial.daysRemaining}일 남음)`,
      mode: 'trial',
      trialMode: true,
      trialDaysRemaining: trial.daysRemaining,
      installDate: trial.installDate,
      expiryDate: trial.expiryDate,
      lastChecked: now,
    };
  }

  const result = validateLicenseKey(licenseKey);

  if (!result.valid) {
    console.log(`[License Scheduler] ❌ 유효하지 않은 라이선스: ${result.error}`);
    console.log(`[License Scheduler] → 평가판 모드로 전환`);
    
    // 라이선스 키가 유효하지 않으면 평가판으로 fallback
    const trial = await checkTrialPeriod();
    
    // Time jump 감지 시 별도 처리
    if (trial.timeJumpDetected) {
      console.error(`[License Scheduler] 🚨 서버 시간 변경 감지: ${trial.timeJumpMessage}`);
      return {
        valid: false,
        error: `시스템 시간 조작 감지: ${trial.timeJumpMessage}`,
        mode: 'restricted',
        trialMode: true,
        trialDaysRemaining: 0,
        installDate: trial.installDate,
        expiryDate: trial.expiryDate,
        lastChecked: now,
      };
    }
    
    if (!trial.isValid) {
      console.log(`[License Scheduler] ❌ 평가판 기간도 만료 (만료일: ${formatDate(trial.expiryDate)})`);
      return {
        valid: false,
        error: '평가판 기간이 만료되었습니다. 라이선스를 적용하세요.',
        mode: 'expired',
        trialMode: true,
        trialDaysRemaining: 0,
        installDate: trial.installDate,
        expiryDate: trial.expiryDate,
        lastChecked: now,
      };
    }
    
    console.log(`[License Scheduler] ✓ 평가판 모드로 운영 (${trial.daysRemaining}일 남음)`);
    return {
      valid: true,
      error: `평가판 모드 (${trial.daysRemaining}일 남음)`,
      mode: 'trial',
      trialMode: true,
      trialDaysRemaining: trial.daysRemaining,
      installDate: trial.installDate,
      expiryDate: trial.expiryDate,
      lastChecked: now,
    };
  }

  if (result.isUnlimited) {
    console.log(`[License Scheduler] ✓ 유효한 라이선스 (무제한)`);
  } else {
    console.log(`[License Scheduler] ✓ 유효한 라이선스 (${result.daysRemaining}일 남음)`);
  }

  return {
    valid: true,
    data: result.data,
    isUnlimited: result.isUnlimited,
    daysRemaining: result.daysRemaining,
    mode: 'full',
    lastChecked: now,
  };
}

/**
 * 다음 새벽 1시까지의 시간 계산 (밀리초)
 */
function getMillisecondsUntilNextRun(): number {
  const now = new Date();
  const next = new Date();
  next.setHours(1, 0, 0, 0); // 새벽 1시로 설정
  
  // 이미 새벽 1시가 지났으면 다음날 새벽 1시로
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  
  return next.getTime() - now.getTime();
}

/**
 * 라이선스 검증 스케줄러 시작
 * 
 * - 즉시 1회 실행 (서버 시작 시)
 * - 이후 매일 새벽 1시(01:00)에 자동 실행
 */
export async function startLicenseScheduler(): Promise<void> {
  if (licenseCheckInterval) {
    console.log('[License Scheduler] 스케줄러가 이미 실행 중입니다');
    return;
  }

  console.log('[License Scheduler] 라이선스 검증 스케줄러 시작');
  console.log('[License Scheduler] 검증 주기: 매일 새벽 1시(01:00)');

  const runCheck = async () => {
    try {
      cachedLicenseStatus = await checkLicense();
      
      const nextCheck = new Date();
      nextCheck.setHours(25, 0, 0, 0); // 다음날 1시
      console.log(`[License Scheduler] 다음 검증: ${nextCheck.toLocaleString('ko-KR')}`);
    } catch (error) {
      console.error('[License Scheduler] 라이선스 검증 중 오류:', error);
      cachedLicenseStatus = {
        valid: false,
        error: '라이선스 검증 중 오류가 발생했습니다.',
        mode: 'unknown',
        lastChecked: new Date(),
      };
    }
  };

  await runCheck();

  const scheduleNextCheck = () => {
    const msUntilNextRun = getMillisecondsUntilNextRun();
    
    licenseCheckInterval = setTimeout(async () => {
      await runCheck();
      scheduleNextCheck();
    }, msUntilNextRun);
    
    const nextCheckTime = new Date(Date.now() + msUntilNextRun);
    console.log(`[License Scheduler] ✓ 다음 새벽 1시 검증 예약됨: ${nextCheckTime.toLocaleString('ko-KR')}`);
  };

  scheduleNextCheck();

  console.log('[License Scheduler] ✓ 스케줄러 시작 완료');
}

/**
 * 라이선스 검증 스케줄러 중지
 */
export function stopLicenseScheduler(): void {
  if (licenseCheckInterval) {
    clearTimeout(licenseCheckInterval);
    licenseCheckInterval = null;
    console.log('[License Scheduler] 스케줄러 중지됨');
  }
}

/**
 * 캐시된 라이선스 상태 조회
 * 
 * 미들웨어에서 매 요청마다 호출하여 캐시된 결과를 사용합니다.
 */
export function getCachedLicenseStatus(): LicenseStatus {
  return cachedLicenseStatus;
}

/**
 * 수동으로 라이선스 검증 실행 (테스트/디버깅용)
 */
export async function manualCheckLicense(): Promise<LicenseStatus> {
  console.log('[License Scheduler] 수동 라이선스 검증 실행');
  cachedLicenseStatus = await checkLicense();
  return cachedLicenseStatus;
}
