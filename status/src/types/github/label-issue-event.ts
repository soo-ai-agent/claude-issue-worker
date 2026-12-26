import type { Label } from "@/types/github/label";
import type { PlainIssueEvent } from "@/types/github/plain-issue-event";

export interface LabelIssueEvent extends PlainIssueEvent {
  readonly label: Label;
}
