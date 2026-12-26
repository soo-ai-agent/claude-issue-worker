import type { Workspace } from "@/types/workspace";

export interface Message {
  readonly workspace: Workspace;
  readonly threadId: string;
  readonly prompt: string;
  // issue-draft 면 코드를 읽기만 하며 이슈 초안을 다듬는다. 없으면 보통 작업 공간
  readonly mode?: string;
}
