import type { ReportCounts } from '../lib/api';

export const REPORT_META = {
  CLOSED: { label: '출입 통제', icon: '⛔', tone: 'bad' },
  NEW_LIGHT: { label: '신규 조명', icon: '💡', tone: 'bad' },
  ACCESS: { label: '접근·주차', icon: '🚧', tone: 'warn' },
  GOOD: { label: '양호', icon: '✅', tone: 'good' },
} as const;

export function ReportBadges({ counts }: { counts?: ReportCounts }) {
  if (!counts) return null;
  const list = (Object.keys(REPORT_META) as (keyof typeof REPORT_META)[]).filter((k) => counts[k] > 0);
  if (!list.length) return null;
  return (
    <span className="badges">
      {list.map((k) => (
        <span key={k} className={`badge ${REPORT_META[k].tone}`} title={`최근 30일 ${REPORT_META[k].label} 제보 ${counts[k]}건`}>
          {REPORT_META[k].icon} {REPORT_META[k].label} {counts[k]}
        </span>
      ))}
    </span>
  );
}
