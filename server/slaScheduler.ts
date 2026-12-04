import { checkSlaBreaches } from './sla/slaEngine';

let slaCheckInterval: NodeJS.Timeout | null = null;

// 다음 새벽 4시까지의 밀리초 계산
function getMillisecondsUntilNextRun(): number {
  const now = new Date();
  const next = new Date();
  next.setHours(4, 0, 0, 0); // 새벽 4시로 설정
  
  // 이미 새벽 4시가 지났으면 다음날 새벽 4시로
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  
  return next.getTime() - now.getTime();
}

export function startSlaScheduler(intervalMinutes: number = 5): void {
  if (slaCheckInterval) {
    console.log('[SLA Scheduler] Scheduler already running');
    return;
  }

  const msUntilNextRun = getMillisecondsUntilNextRun();
  const nextRun = new Date(Date.now() + msUntilNextRun);
  
  console.log(`[SLA Scheduler] Scheduled for daily execution at 04:00 AM`);
  console.log(`[SLA Scheduler] Next run: ${nextRun.toLocaleString('ko-KR')}`);

  const runCheck = async () => {
    try {
      console.log('[SLA Scheduler] Running SLA breach check...');
      const breaches = await checkSlaBreaches();
      
      if (breaches.length > 0) {
        console.log(`[SLA Scheduler] ⚠️  Detected ${breaches.length} SLA breach(es):`);
        breaches.forEach(breach => {
          console.log(`  - Error ID ${breach.errorId}: ${breach.slaType} SLA breach`);
          console.log(`    Due: ${new Date(breach.dueAt * 1000).toLocaleString('ko-KR')}`);
          console.log(`    Breached: ${new Date(breach.breachedAt * 1000).toLocaleString('ko-KR')}`);
        });
      } else {
        console.log('[SLA Scheduler] ✓ No SLA breaches detected');
      }
    } catch (error) {
      console.error('[SLA Scheduler] Error during SLA breach check:', error);
    }
  };

  // 다음 새벽 1시에 실행되도록 예약
  const scheduleNextRun = () => {
    slaCheckInterval = setTimeout(async () => {
      await runCheck();
      // 실행 후 다음날 새벽 1시로 다시 예약
      scheduleNextRun();
    }, getMillisecondsUntilNextRun());
  };

  scheduleNextRun();
  console.log(`[SLA Scheduler] ✓ Scheduler started successfully`);
}

export function stopSlaScheduler(): void {
  if (slaCheckInterval) {
    clearInterval(slaCheckInterval);
    slaCheckInterval = null;
    console.log('[SLA Scheduler] Scheduler stopped');
  }
}
