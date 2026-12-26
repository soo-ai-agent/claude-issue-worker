import type { Workspace } from "@/types/workspace";

export interface Message {
  readonly workspace: Workspace;
  readonly threadId: string;
  readonly prompt: string;
  readonly mode?: string;
}
