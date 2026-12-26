import type { LabelIssueEvent } from "@/types/github/label-issue-event";
import type { PlainIssueEvent } from "@/types/github/plain-issue-event";

export type IssueEvent = PlainIssueEvent | LabelIssueEvent;
