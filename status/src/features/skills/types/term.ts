import type { DetectRule } from "@/features/skills/types/detect-rule";

export interface Term {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly parentIds: readonly string[];
  readonly aliases: readonly string[];
  readonly isAlways: boolean;
  readonly detect: DetectRule | null;
}
