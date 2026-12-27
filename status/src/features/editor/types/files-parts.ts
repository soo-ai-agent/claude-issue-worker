import type { ReactNode } from "react";

import type { CodeRequestSlot } from "@/features/editor/types/code-request-slot";
import type { FileTreeSlot } from "@/features/editor/types/file-tree-slot";
import type { ImpactSlot } from "@/features/editor/types/impact-slot";
import type { SentRequest } from "@/features/editor/types/sent-request";
import type { Comment } from "@/types/github/comment";
import type { PullRequest } from "@/types/github/pull-request";

export interface FilesParts {
  renderTree: (slot: FileTreeSlot) => ReactNode;
  renderImpact: (slot: ImpactSlot) => ReactNode;
  renderRequestForm: (slot: CodeRequestSlot) => ReactNode;
  getSentRequests: (comments: Comment[]) => SentRequest[];
  findReviewedSha: (comments: Comment[]) => string | null;
  findUnreviewedSha: (pullRequest: PullRequest | null, comments: Comment[]) => string | null;
}
