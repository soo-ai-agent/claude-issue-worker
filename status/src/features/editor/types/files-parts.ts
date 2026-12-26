import type { ReactNode } from "react";

import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";
import type { FileTreeSlot } from "@/features/editor/types/file-tree-slot";
import type { ImpactSlot } from "@/features/editor/types/impact-slot";
import type { SentRequest } from "@/features/editor/types/sent-request";
import type { Comment } from "@/types/github/comment";
import type { PullRequest } from "@/types/github/pull-request";

/**
 * 「파일」 화면이 다른 기능에서 가져와 이어 주는 조각과 판단입니다.
 * 편집 기능이 다른 기능을 import 하지 않게, 화면(src/pages/files/files.tsx)이 이 묶음 하나를 넘겨요.
 */
export interface FilesParts {
  readonly renderTree: (slot: FileTreeSlot) => ReactNode;
  readonly renderImpact: (slot: ImpactSlot) => ReactNode;
  readonly renderRequestForm: (slot: CodeRequestSlot) => ReactNode;
  // 이슈 코멘트에서 코드 수정 요청을 골라 읽는다
  readonly sentRequestsOf: (comments: readonly Comment[]) => readonly SentRequest[];
  // 리뷰어가 마지막으로 본 커밋. 리뷰한 적이 없으면 null
  readonly reviewedShaOf: (comments: readonly Comment[]) => string | null;
  // 「통과」로 보이는 PR 의 맨 앞 커밋이 리뷰 뒤에 올라온 것이면 그 커밋
  readonly unreviewedHeadOf: (pullRequest: PullRequest | null, comments: readonly Comment[]) => string | null;
}
