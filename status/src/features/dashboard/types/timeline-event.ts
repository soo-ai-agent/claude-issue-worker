import type { Actor } from "@/features/dashboard/types/actor";

export interface TimelineEvent {
  time: string;
  numberText: string;
  actor: Actor;
  text: string;
  url: string;
}
