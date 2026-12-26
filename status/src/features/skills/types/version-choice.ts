import type { VersionKind } from "@/features/skills/types/version-kind";

export interface VersionChoice {
  readonly kind: VersionKind;
  readonly value: string;
  readonly name: string;
}
