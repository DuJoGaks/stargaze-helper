// 배치 작업 프로세스. 수동 실행: node dist/src/worker.js <작업이름>
import cron from 'node-cron';
import { pool } from './db/pool.js';
import { JOBS, type JobName } from './jobs/index.js';

async function runJob(name: JobName) {
  const started = Date.now();
  try {
    console.log(`[${new Date().toISOString()}] ${await JOBS[name].run()} (${Date.now() - started}ms)`);
  } catch (e) {
    console.error(`[${new Date().toISOString()}] ${name} 실패:`, e);
  }
}

const once = process.argv[2] as JobName | undefined;
if (once) {
  if (!(once in JOBS)) { console.error(`알 수 없는 작업: ${once} (가능: ${Object.keys(JOBS).join(', ')})`); process.exit(1); }
  await runJob(once);
  await pool.end();
} else {
  for (const [name, job] of Object.entries(JOBS) as [JobName, (typeof JOBS)[JobName]][]) {
    cron.schedule(job.cron, () => runJob(name), { timezone: 'Asia/Seoul', name });
    console.log(`등록: ${name} (${job.cron}, KST)`);
  }
}
