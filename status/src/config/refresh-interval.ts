export const RELOAD_INTERVAL_MS: number = 15000;
export const LIVE_INTERVAL_MS: number = 2000;
export const RUNNING_INTERVAL_MS: number = 5000;
export const JOB_WAIT_INTERVAL_MS: number = 10000;
// 엔진의 잡 시간 제한이 30분이라, 그보다 오래 「하는 중」이면 실행이 멈춘 것이다
export const STUCK_TURN_MS: number = 35 * 60 * 1000;
export const WAIT_AFTER_FINISH_MS: number = 2 * RELOAD_INTERVAL_MS;
export const STALE_MS = {
  logs: 60_000,
  skillVersions: 60_000,
  importGraph: 60_000,
  latestTestedPr: 60_000,
  repoCandidates: 5 * 60_000,
  repoSurvey: 5 * 60_000,
  testCatalog: 5 * 60_000,
} as const;
