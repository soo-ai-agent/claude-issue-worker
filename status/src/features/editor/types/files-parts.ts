import type { ReactNode } from "react";

import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";
import type { FileTreeSlot } from "@/features/editor/types/file-tree-slot";
import type { ImpactSlot } from "@/features/editor/types/impact-slot";
import type { SentRequest } from "@/features/editor/types/sent-request";
import type { Comment } from "@/types/github/comment";
import type { PullRequest } from "@/types/github/pull-request";

export interface FilesParts {
  readonly renderTree: (slot: FileTreeSlot) => ReactNode;
  readonly renderImpact: (slot: ImpactSlot) => ReactNode;
  readonly renderRequestForm: (slot: CodeRequestSlot) => ReactNode;
  readonly getSentRequests: (comments: readonly Comment[]) => readonly SentRequest[];
  readonly findReviewedSha: (comments: readonly Comment[]) => string | null;
  readonly findUnreviewedHead: (pullRequest: PullRequest | null, comments: readonly Comment[]) => string | null;
}
