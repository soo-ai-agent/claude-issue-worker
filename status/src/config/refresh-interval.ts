// 조회 주기와 캐시 시간 숫자는 여기에만 적는다
export const RELOAD_INTERVAL_MS: number = 15000;
// 역할이 도는 동안 그 활동만 읽는 간격. 바뀌지 않은 응답은 304 라 사용량이 들지 않는다
export const LIVE_INTERVAL_MS: number = 2000;
// 도는 것이 있는 목록(대화, 테스트 실행)을 읽는 간격. 목록 전체를 읽으므로 활동 하나보다 느리게 읽는다
export const RUNNING_INTERVAL_MS: number = 5000;
// 실행의 잡이 아직 생기지 않았을 때 다시 물어보는 간격
export const JOB_WAIT_INTERVAL_MS: number = 10000;
// 잡 시간 제한(30분)이 지나도 「하는 중」인 차례는 실행이 멈춘 것이다
export const STALE_TURN_MS: number = 35 * 60 * 1000;
// 대화와 실행 목록은 따로 다시 읽는다. 실행이 끝난 직후엔 마지막 기록이 아직 안 읽혔을 수 있어 한 번 더 읽을 만큼 기다린다
export const FINISHED_GRACE_MS: number = 2 * RELOAD_INTERVAL_MS;
// 한 번 읽은 것을 다시 읽지 않고 쓰는 시간. 읽는 것마다 따로 적어, 하나를 바꿔도 다른 것이 함께 바뀌지 않는다
export const STALE_MS = {
  // 로그 목록과 그 워크플로의 실행은 같은 주기로 읽는다
  logs: 60_000,
  skillVersions: 60_000,
  importGraph: 60_000,
  latestTestedPr: 60_000,
  repoCandidates: 5 * 60_000,
  repoSurvey: 5 * 60_000,
  testCatalog: 5 * 60_000,
} as const;
