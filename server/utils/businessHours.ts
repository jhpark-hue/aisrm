/**
 * 업무시간 계산 유틸리티
 * 
 * SLA 시간 계산을 위한 업무시간 기반 날짜/시간 계산 도구
 * - 주말 제외
 * - 공휴일 제외
 * - 업무시간 외 시간 제외 (예: 09:00-18:00)
 */

export interface BusinessHoursConfig {
  operatingHours: '24/7' | 'business_hours';
  businessHoursStart?: string; // "09:00" 형식
  businessHoursEnd?: string; // "18:00" 형식
  businessDays?: number[]; // 0=일요일, 1=월요일, ..., 6=토요일
  excludeHolidays?: boolean;
  holidays?: number[]; // Unix timestamps (날짜만)
}

/**
 * 시간 문자열 (HH:MM)을 분 단위로 변환
 */
function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * 날짜의 시작 시간 (00:00:00) Unix timestamp 반환
 */
function getStartOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/**
 * 특정 날짜가 공휴일인지 확인
 */
function isHoliday(timestamp: number, holidays: number[]): boolean {
  const dayStart = getStartOfDay(timestamp);
  return holidays.some(holiday => getStartOfDay(holiday) === dayStart);
}

/**
 * 특정 날짜가 업무일인지 확인
 */
export function isBusinessDay(
  timestamp: number,
  config: BusinessHoursConfig
): boolean {
  const date = new Date(timestamp);
  const dayOfWeek = date.getDay();

  // 24/7 운영이면 모든 날짜가 업무일
  if (config.operatingHours === '24/7') {
    return true;
  }

  // 업무일 확인
  const businessDays = config.businessDays || [1, 2, 3, 4, 5]; // 기본: 월-금
  if (!businessDays.includes(dayOfWeek)) {
    return false;
  }

  // 공휴일 확인
  if (config.excludeHolidays && config.holidays) {
    if (isHoliday(timestamp, config.holidays)) {
      return false;
    }
  }

  return true;
}

/**
 * 업무시간 내 시간인지 확인
 */
export function isWithinBusinessHours(
  timestamp: number,
  config: BusinessHoursConfig
): boolean {
  // 24/7 운영이면 항상 업무시간
  if (config.operatingHours === '24/7') {
    return true;
  }

  // 업무일이 아니면 false
  if (!isBusinessDay(timestamp, config)) {
    return false;
  }

  const date = new Date(timestamp);
  const currentMinutes = date.getHours() * 60 + date.getMinutes();

  const startMinutes = timeToMinutes(config.businessHoursStart || '09:00');
  const endMinutes = timeToMinutes(config.businessHoursEnd || '18:00');

  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}

/**
 * 다음 업무시간 시작 시간 반환
 */
export function getNextBusinessHourStart(
  timestamp: number,
  config: BusinessHoursConfig
): number {
  // 24/7 운영이면 현재 시간 반환
  if (config.operatingHours === '24/7') {
    return timestamp;
  }

  let current = new Date(timestamp);
  const startTime = config.businessHoursStart || '09:00';
  const [startHour, startMinute] = startTime.split(':').map(Number);

  // 최대 365일까지만 검색 (무한 루프 방지)
  for (let i = 0; i < 365; i++) {
    if (isBusinessDay(current.getTime(), config)) {
      // 업무일인 경우, 업무시간 시작 시간으로 설정
      const businessStart = new Date(current);
      businessStart.setHours(startHour, startMinute, 0, 0);

      // 현재 시간이 업무시간 전이면 오늘의 업무시간 시작
      if (current.getTime() < businessStart.getTime()) {
        return businessStart.getTime();
      }

      // 현재 시간이 업무시간 중이거나 후면 다음날
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, startMinute, 0, 0);
    } else {
      // 업무일이 아니면 다음날
      current.setDate(current.getDate() + 1);
      current.setHours(startHour, startMinute, 0, 0);
    }
  }

  // 365일 내에 업무일을 찾지 못하면 현재 시간 반환
  return timestamp;
}

/**
 * 업무시간 기준으로 N분 후의 시간 계산
 * 
 * @param startTime 시작 시간 (Unix timestamp)
 * @param minutes 추가할 분
 * @param config 업무시간 설정
 * @returns 목표 시간 (Unix timestamp)
 */
export function addBusinessMinutes(
  startTime: number,
  minutes: number,
  config: BusinessHoursConfig
): number {
  // 24/7 운영이면 단순히 분 추가
  if (config.operatingHours === '24/7') {
    return startTime + (minutes * 60 * 1000);
  }

  let remainingMinutes = minutes;
  let current = new Date(startTime);

  // 시작 시간이 업무시간 밖이면 다음 업무시간으로 이동
  if (!isWithinBusinessHours(current.getTime(), config)) {
    current = new Date(getNextBusinessHourStart(current.getTime(), config));
  }

  const startHourMinutes = timeToMinutes(config.businessHoursStart || '09:00');
  const endHourMinutes = timeToMinutes(config.businessHoursEnd || '18:00');
  const dailyBusinessMinutes = endHourMinutes - startHourMinutes;

  // 최대 10년치만 계산 (무한 루프 방지)
  const maxIterations = 365 * 10;
  let iterations = 0;

  while (remainingMinutes > 0 && iterations < maxIterations) {
    iterations++;

    // 현재 시간이 업무일이 아니면 다음 업무일로 이동
    if (!isBusinessDay(current.getTime(), config)) {
      current.setDate(current.getDate() + 1);
      const [startHour, startMinute] = (config.businessHoursStart || '09:00').split(':').map(Number);
      current.setHours(startHour, startMinute, 0, 0);
      continue;
    }

    // 현재 시간의 분 단위 계산
    const currentMinutes = current.getHours() * 60 + current.getMinutes();

    // 오늘 남은 업무시간 (분)
    const remainingTodayMinutes = endHourMinutes - currentMinutes;

    if (remainingMinutes <= remainingTodayMinutes) {
      // 오늘 안에 끝남
      current.setMinutes(current.getMinutes() + remainingMinutes);
      remainingMinutes = 0;
    } else {
      // 다음 업무일로 이동
      remainingMinutes -= remainingTodayMinutes;
      current.setDate(current.getDate() + 1);
      const [startHour, startMinute] = (config.businessHoursStart || '09:00').split(':').map(Number);
      current.setHours(startHour, startMinute, 0, 0);
    }
  }

  return current.getTime();
}

/**
 * 두 시간 사이의 업무시간 (분) 계산
 * 
 * @param startTime 시작 시간 (Unix timestamp)
 * @param endTime 종료 시간 (Unix timestamp)
 * @param config 업무시간 설정
 * @returns 업무시간 (분)
 */
export function getBusinessMinutesBetween(
  startTime: number,
  endTime: number,
  config: BusinessHoursConfig
): number {
  // 24/7 운영이면 단순 시간 차이
  if (config.operatingHours === '24/7') {
    return Math.floor((endTime - startTime) / (60 * 1000));
  }

  let totalMinutes = 0;
  let current = new Date(startTime);
  const end = new Date(endTime);

  const startHourMinutes = timeToMinutes(config.businessHoursStart || '09:00');
  const endHourMinutes = timeToMinutes(config.businessHoursEnd || '18:00');

  // 최대 10년치만 계산 (무한 루프 방지)
  const maxDays = 365 * 10;
  let dayCount = 0;

  while (current < end && dayCount < maxDays) {
    dayCount++;

    // 업무일인지 확인
    if (isBusinessDay(current.getTime(), config)) {
      const currentMinutes = current.getHours() * 60 + current.getMinutes();

      // 오늘의 업무 시작 시간
      const todayStart = new Date(current);
      const [startHour, startMinute] = (config.businessHoursStart || '09:00').split(':').map(Number);
      todayStart.setHours(startHour, startMinute, 0, 0);

      // 오늘의 업무 종료 시간
      const todayEnd = new Date(current);
      const [endHour, endMinute] = (config.businessHoursEnd || '18:00').split(':').map(Number);
      todayEnd.setHours(endHour, endMinute, 0, 0);

      // 실제 시작 시간 (현재 시간 vs 업무 시작 시간 중 늦은 것)
      const actualStart = current < todayStart ? todayStart : current;

      // 실제 종료 시간 (목표 시간 vs 업무 종료 시간 중 빠른 것)
      const actualEnd = end < todayEnd ? end : todayEnd;

      if (actualStart < actualEnd) {
        const minutesThisDay = Math.floor((actualEnd.getTime() - actualStart.getTime()) / (60 * 1000));
        totalMinutes += minutesThisDay;
      }
    }

    // 다음 날로 이동
    current.setDate(current.getDate() + 1);
    const [startHour, startMinute] = (config.businessHoursStart || '09:00').split(':').map(Number);
    current.setHours(startHour, startMinute, 0, 0);
  }

  return totalMinutes;
}

/**
 * SLA 목표 시간이 경과했는지 확인
 */
export function isSlaTimeElapsed(
  dueTime: number,
  currentTime: number = Date.now()
): boolean {
  return currentTime >= dueTime;
}

/**
 * SLA 남은 시간 (분) 계산
 */
export function getSlaRemainingMinutes(
  dueTime: number,
  currentTime: number = Date.now(),
  config: BusinessHoursConfig
): number {
  if (currentTime >= dueTime) {
    return 0;
  }

  return getBusinessMinutesBetween(currentTime, dueTime, config);
}

/**
 * SLA 진행률 (%) 계산
 */
export function getSlaProgressPercentage(
  startTime: number,
  dueTime: number,
  currentTime: number = Date.now(),
  config: BusinessHoursConfig
): number {
  const totalMinutes = getBusinessMinutesBetween(startTime, dueTime, config);
  const elapsedMinutes = getBusinessMinutesBetween(startTime, currentTime, config);

  if (totalMinutes === 0) {
    return 100;
  }

  const percentage = (elapsedMinutes / totalMinutes) * 100;
  return Math.min(Math.max(percentage, 0), 100); // 0-100 사이로 제한
}
