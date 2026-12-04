/**
 * SLA 계산 엔진
 * 
 * SLA 타이머 계산, 위반 감지, 이벤트 추적을 담당하는 핵심 엔진
 */

import { db } from "../db";
import { eq, and, desc } from "drizzle-orm";
import type {
  Error as ErrorType,
  SlaPolicy,
  InsertSlaEvent,
  InsertSlaBreach,
  Holiday,
} from "@shared/schema";
import {
  errors,
  slaPolicies,
  slaEvents,
  slaBreaches,
  holidays,
} from "@shared/schema";
import {
  addBusinessMinutes,
  getBusinessMinutesBetween,
  getSlaProgressPercentage,
  isSlaTimeElapsed,
  type BusinessHoursConfig,
} from "../utils/businessHours";

/**
 * 우선순위에 맞는 SLA 정책 조회
 */
export async function getSlaPolicy(
  priority: string,
  department?: string | null
): Promise<SlaPolicy | null> {
  try {
    // 1. 부서별 정책 찾기 (우선순위 높음)
    if (department) {
      const departmentPolicy = await db
        .select()
        .from(slaPolicies)
        .where(
          and(
            eq(slaPolicies.priority, priority),
            eq(slaPolicies.department, department),
            eq(slaPolicies.isActive, 1)
          )
        )
        .limit(1);

      if (departmentPolicy.length > 0) {
        return departmentPolicy[0];
      }
    }

    // 2. 전체 정책 찾기 (기본값)
    const globalPolicy = await db
      .select()
      .from(slaPolicies)
      .where(
        and(
          eq(slaPolicies.priority, priority),
          eq(slaPolicies.department, null as any),
          eq(slaPolicies.isActive, 1)
        )
      )
      .limit(1);

    return globalPolicy.length > 0 ? globalPolicy[0] : null;
  } catch (error) {
    console.error('SLA 정책 조회 오류:', error);
    return null;
  }
}

/**
 * 공휴일 목록 조회
 */
export async function getHolidays(): Promise<number[]> {
  try {
    const holidayList = await db.select().from(holidays);
    return holidayList.map(h => h.date);
  } catch (error) {
    console.error('공휴일 조회 오류:', error);
    return [];
  }
}

/**
 * SLA 정책에서 업무시간 설정 추출
 */
export async function getBusinessHoursConfig(
  policy: SlaPolicy
): Promise<BusinessHoursConfig> {
  const holidayList = policy.excludeHolidays === 1 
    ? await getHolidays() 
    : [];

  const businessDays = policy.businessDays
    ? policy.businessDays.split(',').map(Number)
    : [1, 2, 3, 4, 5];

  return {
    operatingHours: policy.operatingHours as '24/7' | 'business_hours',
    businessHoursStart: policy.businessHoursStart || '09:00',
    businessHoursEnd: policy.businessHoursEnd || '18:00',
    businessDays,
    excludeHolidays: policy.excludeHolidays === 1,
    holidays: holidayList,
  };
}

/**
 * 오류 생성 시 SLA 타이머 초기화
 */
export async function initializeSlaTimers(errorId: number): Promise<void> {
  try {
    const [error] = await db
      .select()
      .from(errors)
      .where(eq(errors.id, errorId))
      .limit(1);

    if (!error) {
      console.error(`오류 ${errorId}를 찾을 수 없습니다.`);
      return;
    }

    // SLA 정책 조회
    const policy = await getSlaPolicy(error.priority, error.system);
    
    if (!policy) {
      console.log(`오류 ${errorId}에 적용할 SLA 정책이 없습니다.`);
      return;
    }

    const config = await getBusinessHoursConfig(policy);
    // Convert seconds to milliseconds for Date operations
    const createdAtMs = (error.createdAt || Math.floor(Date.now() / 1000)) * 1000;

    // 응답 시간 목표 계산
    const slaResponseDueMs = addBusinessMinutes(
      createdAtMs,
      policy.responseTimeMinutes,
      config
    );

    // 해결 시간 목표 계산
    const slaResolutionDueMs = addBusinessMinutes(
      createdAtMs,
      policy.resolutionTimeMinutes,
      config
    );

    // 오류 테이블 업데이트 (convert ms back to seconds for storage)
    await db
      .update(errors)
      .set({
        slaResponseDue: Math.floor(slaResponseDueMs / 1000),
        slaResolutionDue: Math.floor(slaResolutionDueMs / 1000),
        slaResponseStatus: 'pending',
        slaResolutionStatus: 'pending',
        updatedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(errors.id, errorId));

    // SLA 이벤트 기록 (seconds)
    await recordSlaEvent({
      errorId,
      eventType: 'created',
      eventTime: Math.floor(createdAtMs / 1000),
      metadata: JSON.stringify({
        policyId: policy.id,
        responseTimeMinutes: policy.responseTimeMinutes,
        resolutionTimeMinutes: policy.resolutionTimeMinutes,
        slaResponseDue: Math.floor(slaResponseDueMs / 1000),
        slaResolutionDue: Math.floor(slaResolutionDueMs / 1000),
      }),
    });

    console.log(`SLA 타이머 초기화 완료 - 오류 ${errorId}`);
  } catch (error) {
    console.error('SLA 타이머 초기화 오류:', error);
  }
}

/**
 * 첫 응답 시간 기록
 */
export async function recordFirstResponse(
  errorId: number,
  userId?: string,
  username?: string
): Promise<void> {
  try {
    const [error] = await db
      .select()
      .from(errors)
      .where(eq(errors.id, errorId))
      .limit(1);

    if (!error || error.firstResponseAt) {
      return; // 이미 응답 기록됨
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const slaResponseDueSeconds = error.slaResponseDue || nowSeconds;
    
    // 응답 SLA 상태 결정 (compare in seconds)
    let slaResponseStatus: string;
    if (error.slaPausedAt) {
      slaResponseStatus = 'paused';
    } else if (nowSeconds <= slaResponseDueSeconds) {
      slaResponseStatus = 'met';
    } else {
      slaResponseStatus = 'breached';
    }

    // 오류 테이블 업데이트 (seconds)
    await db
      .update(errors)
      .set({
        firstResponseAt: nowSeconds,
        slaResponseStatus,
        updatedAt: nowSeconds,
      })
      .where(eq(errors.id, errorId));

    // SLA 이벤트 기록 (seconds)
    await recordSlaEvent({
      errorId,
      eventType: 'first_response',
      eventTime: nowSeconds,
      userId,
      username,
      metadata: JSON.stringify({
        slaResponseDue: slaResponseDueSeconds,
        actualResponseTime: nowSeconds,
        status: slaResponseStatus,
      }),
    });

    // 위반 시 위반 기록 생성
    if (slaResponseStatus === 'breached') {
      await recordSlaBreach(errorId, 'response');
    }

    console.log(`첫 응답 기록 완료 - 오류 ${errorId}, 상태: ${slaResponseStatus}`);
  } catch (error) {
    console.error('첫 응답 기록 오류:', error);
  }
}

/**
 * 오류 해결 시간 기록
 */
export async function recordResolution(
  errorId: number,
  userId?: string,
  username?: string
): Promise<void> {
  try {
    const [error] = await db
      .select()
      .from(errors)
      .where(eq(errors.id, errorId))
      .limit(1);

    if (!error) {
      return;
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const slaResolutionDueSeconds = error.slaResolutionDue || nowSeconds;
    
    // 해결 SLA 상태 결정 (compare in seconds)
    let slaResolutionStatus: string;
    if (error.slaPausedAt) {
      slaResolutionStatus = 'paused';
    } else if (nowSeconds <= slaResolutionDueSeconds) {
      slaResolutionStatus = 'met';
    } else {
      slaResolutionStatus = 'breached';
    }

    // 오류 테이블 업데이트 (seconds)
    await db
      .update(errors)
      .set({
        slaResolutionStatus,
        updatedAt: nowSeconds,
      })
      .where(eq(errors.id, errorId));

    // SLA 이벤트 기록 (seconds)
    await recordSlaEvent({
      errorId,
      eventType: 'resolved',
      eventTime: nowSeconds,
      userId,
      username,
      metadata: JSON.stringify({
        slaResolutionDue: slaResolutionDueSeconds,
        actualResolutionTime: nowSeconds,
        status: slaResolutionStatus,
      }),
    });

    // 위반 시 위반 기록 생성/업데이트
    if (slaResolutionStatus === 'breached') {
      await recordSlaBreach(errorId, 'resolution');
    }

    console.log(`해결 시간 기록 완료 - 오류 ${errorId}, 상태: ${slaResolutionStatus}`);
  } catch (error) {
    console.error('해결 시간 기록 오류:', error);
  }
}

/**
 * SLA 일시정지
 */
export async function pauseSla(
  errorId: number,
  reason: string,
  userId?: string,
  username?: string
): Promise<void> {
  try {
    const nowSeconds = Math.floor(Date.now() / 1000);

    await db
      .update(errors)
      .set({
        slaPausedAt: nowSeconds,
        slaPauseReason: reason,
        slaResponseStatus: 'paused',
        slaResolutionStatus: 'paused',
        updatedAt: nowSeconds,
      })
      .where(eq(errors.id, errorId));

    await recordSlaEvent({
      errorId,
      eventType: 'paused',
      eventTime: nowSeconds,
      userId,
      username,
      metadata: JSON.stringify({ reason }),
    });

    console.log(`SLA 일시정지 - 오류 ${errorId}, 사유: ${reason}`);
  } catch (error) {
    console.error('SLA 일시정지 오류:', error);
  }
}

/**
 * SLA 재개
 */
export async function resumeSla(
  errorId: number,
  userId?: string,
  username?: string
): Promise<void> {
  try {
    const [error] = await db
      .select()
      .from(errors)
      .where(eq(errors.id, errorId))
      .limit(1);

    if (!error || !error.slaPausedAt) {
      return; // 일시정지 상태가 아님
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const pausedDuration = nowSeconds - error.slaPausedAt; // 초 단위
    const totalPausedTime = (error.slaTotalPausedTime || 0) + pausedDuration;

    // SLA 목표 시간 조정 (add paused seconds to due timestamps)
    const newResponseDue = error.slaResponseDue ? error.slaResponseDue + pausedDuration : null;
    const newResolutionDue = error.slaResolutionDue ? error.slaResolutionDue + pausedDuration : null;

    await db
      .update(errors)
      .set({
        slaPausedAt: null,
        slaPauseReason: null,
        slaTotalPausedTime: totalPausedTime,
        slaResponseDue: newResponseDue,
        slaResolutionDue: newResolutionDue,
        slaResponseStatus: 'pending',
        slaResolutionStatus: 'pending',
        updatedAt: nowSeconds,
      })
      .where(eq(errors.id, errorId));

    await recordSlaEvent({
      errorId,
      eventType: 'resumed',
      eventTime: nowSeconds,
      userId,
      username,
      metadata: JSON.stringify({
        pausedDuration,
        totalPausedTime,
        newResponseDue,
        newResolutionDue,
      }),
    });

    console.log(`SLA 재개 - 오류 ${errorId}, 일시정지 시간: ${pausedDuration}초`);
  } catch (error) {
    console.error('SLA 재개 오류:', error);
  }
}

/**
 * SLA 이벤트 기록
 */
export async function recordSlaEvent(event: InsertSlaEvent): Promise<void> {
  try {
    await db.insert(slaEvents).values({
      ...event,
      createdAt: Math.floor(Date.now() / 1000),
    });
  } catch (error) {
    console.error('SLA 이벤트 기록 오류:', error);
  }
}

/**
 * SLA 위반 기록
 */
async function recordSlaBreach(
  errorId: number,
  breachType: 'response' | 'resolution'
): Promise<void> {
  try {
    const [error] = await db
      .select()
      .from(errors)
      .where(eq(errors.id, errorId))
      .limit(1);

    if (!error) {
      return;
    }

    // SLA 정책 조회
    const policy = await getSlaPolicy(error.priority, error.system);
    if (!policy) {
      return;
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    const targetTimeSeconds = breachType === 'response' 
      ? error.slaResponseDue 
      : error.slaResolutionDue;
    
    const actualTimeSeconds = breachType === 'response' 
      ? error.firstResponseAt 
      : nowSeconds;

    if (!targetTimeSeconds || !actualTimeSeconds) {
      return;
    }

    const config = await getBusinessHoursConfig(policy);
    // Convert seconds to milliseconds for business hours calculation
    const breachTimeMinutes = getBusinessMinutesBetween(
      targetTimeSeconds * 1000, 
      actualTimeSeconds * 1000, 
      config
    );

    // 기존 위반 기록 확인
    const existingBreach = await db
      .select()
      .from(slaBreaches)
      .where(
        and(
          eq(slaBreaches.errorId, errorId),
          eq(slaBreaches.breachType, breachType)
        )
      )
      .limit(1);

    if (existingBreach.length > 0) {
      // 업데이트 (store in seconds)
      await db
        .update(slaBreaches)
        .set({
          actualTime: actualTimeSeconds,
          breachTimeMinutes,
          isResolved: 1,
        })
        .where(eq(slaBreaches.id, existingBreach[0].id));
    } else {
      // 새로 생성 (store in seconds)
      await db.insert(slaBreaches).values({
        errorId,
        breachType,
        slaPolicyId: policy.id,
        targetTime: targetTimeSeconds,
        actualTime: actualTimeSeconds,
        breachTimeMinutes,
        isResolved: breachType === 'resolution' ? 1 : 0,
        escalated: 0,
        createdAt: nowSeconds,
      });
    }

    console.log(`SLA 위반 기록 - 오류 ${errorId}, 타입: ${breachType}, 위반 시간: ${breachTimeMinutes}분`);
  } catch (error) {
    console.error('SLA 위반 기록 오류:', error);
  }
}

export interface SlaBreach {
  errorId: number;
  slaType: 'response' | 'resolution';
  dueAt: number;
  breachedAt: number;
}

/**
 * SLA 위반 감지 (스케줄러용)
 * 
 * 모든 진행중인 오류를 확인하고 SLA 위반 여부 체크
 */
export async function checkSlaBreaches(): Promise<SlaBreach[]> {
  const breaches: SlaBreach[] = [];
  
  try {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const nowMs = nowSeconds * 1000;

    // 진행중인 오류 조회
    const activeErrors = await db
      .select()
      .from(errors)
      .where(
        and(
          eq(errors.status, '진행중'),
          eq(errors.slaResolutionStatus, 'pending')
        )
      );

    for (const error of activeErrors) {
      // 응답 SLA 확인
      if (
        error.slaResponseStatus === 'pending' &&
        error.slaResponseDue &&
        !error.firstResponseAt &&
        isSlaTimeElapsed(error.slaResponseDue * 1000, nowMs)
      ) {
        await db
          .update(errors)
          .set({
            slaResponseStatus: 'breached',
            updatedAt: nowSeconds,
          })
          .where(eq(errors.id, error.id));

        await recordSlaBreach(error.id, 'response');
        
        breaches.push({
          errorId: error.id,
          slaType: 'response',
          dueAt: error.slaResponseDue,
          breachedAt: nowSeconds,
        });
      }

      // 해결 SLA 확인
      if (
        error.slaResolutionDue &&
        isSlaTimeElapsed(error.slaResolutionDue * 1000, nowMs)
      ) {
        await db
          .update(errors)
          .set({
            slaResolutionStatus: 'breached',
            updatedAt: nowSeconds,
          })
          .where(eq(errors.id, error.id));

        await recordSlaBreach(error.id, 'resolution');
        
        breaches.push({
          errorId: error.id,
          slaType: 'resolution',
          dueAt: error.slaResolutionDue,
          breachedAt: nowSeconds,
        });
      }
    }

    console.log(`SLA 위반 감지 완료 - 확인된 오류: ${activeErrors.length}건, 위반: ${breaches.length}건`);
  } catch (error) {
    console.error('SLA 위반 감지 오류:', error);
  }
  
  return breaches;
}

/**
 * SLA 상태 정보 조회
 */
export interface SlaStatus {
  responseStatus: string;
  resolutionStatus: string;
  responseProgress: number; // 0-100%
  resolutionProgress: number; // 0-100%
  responseRemainingMinutes: number;
  resolutionRemainingMinutes: number;
  isResponseWarning: boolean; // 80% 도달
  isResolutionWarning: boolean;
}

export async function getSlaStatus(errorId: number): Promise<SlaStatus | null> {
  try {
    const [error] = await db
      .select()
      .from(errors)
      .where(eq(errors.id, errorId))
      .limit(1);

    if (!error || !error.slaResponseDue || !error.slaResolutionDue) {
      return null;
    }

    const policy = await getSlaPolicy(error.priority, error.system);
    if (!policy) {
      return null;
    }

    const config = await getBusinessHoursConfig(policy);
    const nowMs = Date.now();
    const nowSeconds = Math.floor(nowMs / 1000);
    const createdAtMs = (error.createdAt || nowSeconds) * 1000;

    // 응답 진행률 (convert all to milliseconds for calculation)
    const responseProgress = getSlaProgressPercentage(
      createdAtMs,
      error.slaResponseDue * 1000,
      (error.firstResponseAt || nowSeconds) * 1000,
      config
    );

    // 해결 진행률
    const resolutionProgress = getSlaProgressPercentage(
      createdAtMs,
      error.slaResolutionDue * 1000,
      nowMs,
      config
    );

    return {
      responseStatus: error.slaResponseStatus || 'pending',
      resolutionStatus: error.slaResolutionStatus || 'pending',
      responseProgress,
      resolutionProgress,
      responseRemainingMinutes: error.firstResponseAt 
        ? 0 
        : getBusinessMinutesBetween(nowMs, error.slaResponseDue * 1000, config),
      resolutionRemainingMinutes: getBusinessMinutesBetween(nowMs, error.slaResolutionDue * 1000, config),
      isResponseWarning: responseProgress >= (policy.warningThreshold || 80) && !error.firstResponseAt,
      isResolutionWarning: resolutionProgress >= (policy.warningThreshold || 80),
    };
  } catch (error) {
    console.error('SLA 상태 조회 오류:', error);
    return null;
  }
}
