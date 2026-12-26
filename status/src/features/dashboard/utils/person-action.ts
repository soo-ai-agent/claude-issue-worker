import { ISSUES_PATH, LOGS_PATH, TESTS_PATH, issuePath } from "@/config/paths";

/** 답을 고르면 가는 길입니다. 모두 이미 있는 화면과 동작이에요. */
export enum PersonAction {
  MERGE = "merge",
  COMMENT = "comment",
  // 테스트와 리뷰 다시 돌리기. 이슈 화면에서는 그 자리에서 돌리고, 목록에서는 이슈 화면으로 보낸다
  RERUN = "rerun",
  EDIT = "edit",
  CLOSE = "close",
  LOGS = "logs",
  SETTINGS = "settings",
}

/** 누르면 어디로 가고 거기서 무엇을 하는지입니다. 바로 실행하지 않는 버튼은 그렇다고 적어요. */
export const PERSON_ACTION_NOTE: Record<PersonAction, string> = {
  [PersonAction.MERGE]: "PR 화면으로 가요. 거기서 병합 버튼을 눌러야 병합돼요.",
  [PersonAction.COMMENT]: "코멘트 칸으로 가요. 적어서 남기면 일꾼이 읽고 다시 시작해요.",
  [PersonAction.RERUN]: "이슈 화면으로 가요. 거기서 이 버튼을 한 번 더 누르면 테스트와 리뷰를 다시 돌려요.",
  [PersonAction.EDIT]: "이슈 고치기 화면으로 가요. 고친 뒤 코멘트를 한 줄 남겨야 다시 시작해요.",
  [PersonAction.CLOSE]: "이슈 목록으로 가요. 이 이슈 줄의 「닫기」를 누르면 끝나요.",
  [PersonAction.LOGS]: "로그 화면으로 가요. 읽기만 하는 화면이라 바뀌는 것은 없어요.",
  [PersonAction.SETTINGS]: "테스트 설정 화면으로 가요. 거기서 빈칸을 채워요.",
};

/**
 * 답을 고르면 가는 주소를 돌려줍니다.
 *
 * @param action - 고른 답의 동작.
 * @param issueNumber - 이슈 번호.
 * @returns 대시보드 안의 주소.
 */
export function pathOfPersonAction(action: PersonAction, issueNumber: number): string {
  switch (action) {
    case PersonAction.MERGE:
      return issuePath(issueNumber, "pr");
    case PersonAction.EDIT:
      return issuePath(issueNumber, "edit");
    case PersonAction.CLOSE:
      return ISSUES_PATH;
    case PersonAction.LOGS:
      return LOGS_PATH;
    case PersonAction.SETTINGS:
      return `${TESTS_PATH}/settings`;
    case PersonAction.COMMENT:
    case PersonAction.RERUN:
      return issuePath(issueNumber, "overview");
  }
}
