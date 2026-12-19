/**
 * 상태 표시의 색입니다. 뜻은 늘 글자로도 함께 보여 줍니다.
 *
 * - RUNNING: 지금 도는 일. 초록 점이 깜빡여요. 끝난 일에는 쓰지 않아요
 * - WAITING: 사람이나 다른 일을 기다려요. 주황
 * - FAILED: 실패, 막힘, 오류. 빨강
 * - DONE: 끝난 일(닫힘, 병합). 회색 바탕에 초록 점
 * - OK: 멈춰 있는 좋은 상태(성공, 통과, 있음, 켜짐, 저장됨). 초록 바탕, 깜빡이지 않아요
 * - IDLE: 모름, 아직 안 봄, 판정 없음, 꺼짐. 회색
 */
export enum StatusTone {
  RUNNING = "running",
  WAITING = "waiting",
  FAILED = "failed",
  DONE = "done",
  OK = "ok",
  IDLE = "idle",
}
