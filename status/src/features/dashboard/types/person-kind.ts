/** 사람에게 하는 부탁의 종류입니다. 배지의 말로도 보여 줘요. */
export enum PersonKind {
  // 결정해 주세요. 예: 병합할지
  DECIDE = "decide",
  // 알려 주세요. 예: 완료 기준, 고칠 방향
  ANSWER = "answer",
  // 직접 해 주세요. 예: 확인하기, 설정 채우기
  DO = "do",
  // 할 일 없음. 기다리면 돼요
  WAIT = "wait",
}
