import { storage } from '../storage';

export async function seedDefaultSlaPolicies() {
  try {
    const existingPolicies = await storage.getAllSlaPolicies();
    
    if (existingPolicies.length > 0) {
      console.log('[SLA] Default policies already exist, skipping seed');
      return;
    }

    console.log('[SLA] Creating default SLA policies...');
    
    // Use seconds instead of milliseconds for PostgreSQL integer type
    const now = Math.floor(Date.now() / 1000);

    const defaultPolicies = [
      {
        name: 'P1 - 긴급',
        description: 'P1 우선순위 오류에 대한 SLA 정책 (1시간 응답, 4시간 해결)',
        priority: '긴급',
        responseTimeMinutes: 60,
        resolutionTimeMinutes: 240,
        isActive: 1,
      },
      {
        name: 'P2 - 높음',
        description: 'P2 우선순위 오류에 대한 SLA 정책 (2시간 응답, 8시간 해결)',
        priority: '높음',
        responseTimeMinutes: 120,
        resolutionTimeMinutes: 480,
        isActive: 1,
      },
      {
        name: 'P3 - 보통',
        description: 'P3 우선순위 오류에 대한 SLA 정책 (4시간 응답, 2일 해결)',
        priority: '보통',
        responseTimeMinutes: 240,
        resolutionTimeMinutes: 2880,
        isActive: 1,
      },
      {
        name: 'P4 - 낮음',
        description: 'P4 우선순위 오류에 대한 SLA 정책 (8시간 응답, 5일 해결)',
        priority: '낮음',
        responseTimeMinutes: 480,
        resolutionTimeMinutes: 7200,
        isActive: 1,
      },
    ];

    for (const policy of defaultPolicies) {
      await storage.createSlaPolicy(policy);
      console.log(`[SLA] Created policy: ${policy.name}`);
    }

    console.log('[SLA] Default SLA policies created successfully');
  } catch (error) {
    console.error('[SLA] Failed to seed default policies:', error);
  }
}

export async function seedDefaultHolidays() {
  try {
    const existingHolidays = await storage.getAllHolidays();
    
    if (existingHolidays.length > 0) {
      console.log('[SLA] Holidays already exist, skipping seed');
      return;
    }

    console.log('[SLA] Creating default holidays for 2025...');

    // Convert to seconds for PostgreSQL integer type
    const holidays2025 = [
      { date: Math.floor(new Date('2025-01-01').getTime() / 1000), name: '신정' },
      { date: Math.floor(new Date('2025-01-28').getTime() / 1000), name: '설날 연휴' },
      { date: Math.floor(new Date('2025-01-29').getTime() / 1000), name: '설날' },
      { date: Math.floor(new Date('2025-01-30').getTime() / 1000), name: '설날 연휴' },
      { date: Math.floor(new Date('2025-03-01').getTime() / 1000), name: '삼일절' },
      { date: Math.floor(new Date('2025-03-03').getTime() / 1000), name: '대체공휴일' },
      { date: Math.floor(new Date('2025-05-05').getTime() / 1000), name: '어린이날' },
      { date: Math.floor(new Date('2025-05-06').getTime() / 1000), name: '석가탄신일' },
      { date: Math.floor(new Date('2025-06-06').getTime() / 1000), name: '현충일' },
      { date: Math.floor(new Date('2025-08-15').getTime() / 1000), name: '광복절' },
      { date: Math.floor(new Date('2025-10-03').getTime() / 1000), name: '개천절' },
      { date: Math.floor(new Date('2025-10-05').getTime() / 1000), name: '추석 연휴' },
      { date: Math.floor(new Date('2025-10-06').getTime() / 1000), name: '추석' },
      { date: Math.floor(new Date('2025-10-07').getTime() / 1000), name: '추석 연휴' },
      { date: Math.floor(new Date('2025-10-08').getTime() / 1000), name: '대체공휴일' },
      { date: Math.floor(new Date('2025-10-09').getTime() / 1000), name: '한글날' },
      { date: Math.floor(new Date('2025-12-25').getTime() / 1000), name: '크리스마스' },
    ];

    for (const holiday of holidays2025) {
      await storage.createHoliday(holiday);
      const dateStr = new Date(holiday.date * 1000).toISOString().split('T')[0];
      console.log(`[SLA] Created holiday: ${holiday.name} (${dateStr})`);
    }

    console.log('[SLA] Default holidays created successfully');
  } catch (error) {
    console.error('[SLA] Failed to seed holidays:', error);
  }
}
