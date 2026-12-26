import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainFile } from "@/features/brain/types/brain-file";

export interface BrainVault {
  readonly branch: string;
  readonly entries: readonly BrainEntry[];
  // 읽은 노트. 너무 많으면 앞의 일부만 읽는다
  readonly files: readonly BrainFile[];
  readonly noteCount: number;
}
