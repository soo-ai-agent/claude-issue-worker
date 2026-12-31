import type { Actor } from "@/features/dashboard/types/actor";

export interface TimelineEvent {
  time: string;
  numberText: string;
  isPullRequest: boolean;
  actor: Actor;
  text: string;
  url: string;
}
