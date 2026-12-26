import type { RoleKey } from "@/config/engine";

export interface LogFile {
  readonly role: RoleKey;
  readonly runId: number;
  readonly attempt: number;
  readonly hasJsonl: boolean;
  readonly logBytes: number;
}
