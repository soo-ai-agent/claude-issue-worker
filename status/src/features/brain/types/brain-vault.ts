import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainFile } from "@/features/brain/types/brain-file";

export interface BrainVault {
  branch: string;
  entries: BrainEntry[];
  files: BrainFile[];
  noteCount: number;
}
