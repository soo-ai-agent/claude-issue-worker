import type { IssueCard } from "@/features/dashboard/types/stage";

export enum Actor {
  PERSON = "사람",
  DISPATCH = "착수",
  WORKER = "일꾼",
  TESTER = "테스터",
  REVIEWER = "리뷰어",
  ENGINE = "엔진",
}

export interface TimelineEvent {
  readonly at: string;
  readonly numberText: string;
  readonly actor: Actor;
  readonly text: string;
  readonly url: string;
}

export interface TimelineDay {
  readonly day: string;
  readonly events: readonly TimelineEvent[];
}

export enum TimeUnit {
  HOUR = "시간",
  DAY = "일",
}

export interface TimelineLane {
  readonly key: string;
  readonly card: IssueCard | null;
  readonly events: TimelineEvent[];
}
