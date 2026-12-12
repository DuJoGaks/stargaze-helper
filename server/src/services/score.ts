import cfg from '../../config/score.json' with { type: 'json' };

export interface HourInput {
  lightGrade: number;
  sky: number | null;    // 기상청 SKY 1 맑음 / 3 구름많음 / 4 흐림
  pty: number | null;    // 기상청 PTY 0 없음 / 1~4 강수
  moonAlt: number;       // 달 고도(°)
  moonIllum: number;     // 달 조도 0~1
}

export interface HourScore {
  score: number | null;  // 예보 없음이면 null
  gated: boolean;        // 흐림·강수로 0점 처리
  light: number;
  sky: number | null;
  moon: number;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function lightComponent(grade: number): number {
  return (cfg.lightByGrade as Record<string, number>)[String(grade)] ?? 0;
}

export function moonComponent(alt: number, illum: number): number {
  return alt <= 0 ? 1 : 1 - illum * Math.sin((alt * Math.PI) / 180);
}

export function hourScore(h: HourInput): HourScore {
  const light = lightComponent(h.lightGrade);
  const moon = moonComponent(h.moonAlt, h.moonIllum);
  if (h.sky === null || h.pty === null) return { score: null, gated: false, light, sky: null, moon };
  const gated = (cfg.gate.blockPrecipitation && h.pty !== 0) || cfg.gate.skyCodes.includes(h.sky);
  const sky = (cfg.skyByCode as Record<string, number>)[String(h.sky)] ?? 0;
  if (gated) return { score: 0, gated: true, light, sky, moon };
  const w = cfg.weights;
  return { score: round1(100 * (w.light * light + w.sky * sky + w.moon * moon)), gated: false, light, sky, moon };
}

/** 빛·달만으로 본 점수 (날씨 정보가 없을 때 참고용) */
export function clearSkyScore(lightGrade: number, moonAlt: number, moonIllum: number): number {
  return hourScore({ lightGrade, sky: 1, pty: 0, moonAlt, moonIllum }).score!;
}
