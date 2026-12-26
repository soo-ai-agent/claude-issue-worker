import type { Label } from "@/types/github/label";
import type { PlainIssueEvent } from "@/types/github/plain-issue-event";

/** 라벨을 붙이거나 뗀 기록에만 label 이 있습니다. */
export interface LabelIssueEvent extends PlainIssueEvent {
  readonly label: Label;
}
