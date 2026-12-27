import type { RoleKey } from "@/config/engine";

export interface LogFile {
  role: RoleKey;
  runId: number;
  attempt: number;
  hasJsonl: boolean;
  logBytes: number;
}
