import type { LogTarget } from "@/features/logs/types/log-target";
import type { WorkspaceTarget } from "@/features/logs/types/workspace-target";

/** 로그 목록 한 줄의 대상입니다. */
export type LogRowTarget = LogTarget | WorkspaceTarget;
