import type { DetectRule } from "@/features/skills/types/detect-rule";

export interface Term {
  id: string;
  label: string;
  description: string;
  parentIds: string[];
  aliases: string[];
  isAlways: boolean;
  detect: DetectRule | null;
}
