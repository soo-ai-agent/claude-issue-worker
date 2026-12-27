import type { VersionKind } from "@/features/skills/types/version-kind";

export interface VersionChoice {
  kind: VersionKind;
  value: string;
  name: string;
}
