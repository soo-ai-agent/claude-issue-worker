/** 스킬을 고치는 이슈를 만들지 못한 까닭입니다. */
export enum FixFailure {
  // GitHub 이 이슈 만들기를 받아 주지 않았다
  REQUEST = "REQUEST",
  // 기록 브랜치에 실패 로그가 없다
  NO_LOG = "NO_LOG",
}
