// 사람이 할 일의 버튼을 어디로 가는 링크로 그릴지 정한다.
import { getIssuePath } from "@/config/paths";
import {
  PERSON_ACTION_TEXT,
  PersonAction,
  type PersonGuide,
  findPersonActionPath,
} from "@/features/dashboard/utils/person";
import type { Comment } from "@/types/github";

// 옮겨 간 화면에게 「코멘트 칸으로 가라」고 알리는 표시
interface ToCommentState {
  toComment: true;
}

export interface PersonLink {
  label: string;
  path: string;
  state: ToCommentState | null;
}

// reasonComment: 목록 화면은 undefined, 이슈 화면은 이유가 적힌 코멘트이거나 없으면 null 이다.
export function makePersonLinks(
  actions: PersonAction[],
  issueNumber: number,
  reasonComment: Comment | null | undefined,
): PersonLink[] {
  const links: PersonLink[] = [];
  for (const action of actions) {
    const link = findPersonLink(action, issueNumber, reasonComment);
    if (link !== null) {
      links.push(link);
    }
  }
  return links;
}

// 목록에서 할 일 한 건 옆에 두는 버튼 하나. 홈의 「내가 할 일」과 이슈 목록이 함께 쓴다.
// 할 일이 없다고 알리는 안내면 null 이다
export function findFirstPersonLink(guide: PersonGuide, issueNumber: number): PersonLink | null {
  if (guide.actions.length === 0) {
    return null;
  }
  const link = findPersonLink(guide.actions[0], issueNumber, undefined);
  if (link !== null) {
    return link;
  }
  // 「다시 돌리기」처럼 그 자리에서 누르는 버튼은 이슈 개요의 할 일에 있다
  return { label: "할 일 보기", path: getIssuePath(issueNumber, "overview"), state: null };
}

function findPersonLink(
  action: PersonAction,
  issueNumber: number,
  reasonComment: Comment | null | undefined,
): PersonLink | null {
  // 이슈 화면에는 이유가 이미 보이므로 「이유 보기」를 뺀다. 이유가 없으면 역할별 기록으로 보낸다.
  const isIssueScreen = reasonComment !== undefined;
  if (action === PersonAction.REASON && isIssueScreen) {
    if (reasonComment !== null) {
      return null;
    }
    return { label: "역할별 기록 보기", path: getIssuePath(issueNumber, "relay"), state: null };
  }

  const path = findPersonActionPath(action, issueNumber);
  if (path === null) {
    return null;
  }
  return {
    label: PERSON_ACTION_TEXT[action],
    path,
    state: action === PersonAction.COMMENT ? { toComment: true } : null,
  };
}
