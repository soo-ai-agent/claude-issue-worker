import type { Turn } from "@/types/turn";

export interface Thread {
  readonly id: string;
  readonly title: string;
  readonly turns: readonly Turn[];
  readonly issue?: number;
}
