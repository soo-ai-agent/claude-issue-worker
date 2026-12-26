/**
 * 사람이 할 일이 생긴 까닭입니다. 앞의 다섯(HALTED ~ LIMIT)은 라벨만으로 알 수 있고(목록 화면), 나머지는 엔진이 남긴 코멘트를 읽어야 알 수 있어요(이슈 화면).
 * 까닭마다의 문장과 할 일은 utils/person.ts 의 표 한 곳에 있어요.
 */
export enum PersonCause {
  HALTED = "halted",
  STALE = "stale",
  NOT_STARTED = "not-started",
  MERGE = "merge",
  LIMIT = "limit",
  QUESTION = "question",
  NO_CHANGE = "no-change",
  TEST_ROUNDS = "test-rounds",
  TEST_UNKNOWN = "test-unknown",
  TEST_BY_PERSON = "test-by-person",
  REVIEW_ROUNDS = "review-rounds",
  REVIEW_UNKNOWN = "review-unknown",
  CI_ROUNDS = "ci-rounds",
  MERGE_FAILED = "merge-failed",
  NEXT_FAILED = "next-failed",
  SETTINGS_MISSING = "settings-missing",
  FORBIDDEN_FILES = "forbidden-files",
  WORK_FAILED = "work-failed",
  CHECK_FAILED = "check-failed",
}
