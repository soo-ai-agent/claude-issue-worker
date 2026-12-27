import type { Workspace } from "@/types/workspace";

export interface Message {
  workspace: Workspace;
  threadId: string;
  prompt: string;
  mode?: string;
}
