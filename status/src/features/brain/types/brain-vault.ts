import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainFile } from "@/features/brain/types/brain-file";

export interface BrainVault {
  readonly branch: string;
  readonly entries: readonly BrainEntry[];
  readonly files: readonly BrainFile[];
  readonly noteCount: number;
}
