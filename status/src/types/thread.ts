import type { Turn } from "@/types/turn";

export interface Thread {
  id: string;
  title: string;
  turns: Turn[];
  issue?: number;
}
