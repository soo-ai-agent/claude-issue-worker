import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useFileDraft } from "@/features/dashboard/hooks/use-file-draft";
import { BodyMode } from "@/features/dashboard/types/body-mode";
import type { DraftEditorView } from "@/features/dashboard/types/draft-editor-view";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { type ReceivedDraft, findLastDraft } from "@/features/dashboard/utils/issue-draft";
import type { NewIssue } from "@/types/new-issue";
import type { Issue } from "@/types/github/issue";
import type { Turn } from "@/types/turn";

export function useDraftEditor(threadId: string, turns: readonly Turn[], isBusy: boolean): DraftEditorView {
  const [title, setTitle] = useState<string>("");
  const [body, setBody] = useState<string>("");
  const [bodyMode, setBodyMode] = useState<BodyMode>(BodyMode.PREVIEW);
  const [appliedRunId, setAppliedRunId] = useState<number>(0);
  const creation: UseMutationResult<Issue, Error, NewIssue> = useFileDraft(threadId);

  const received: ReceivedDraft | null = findLastDraft(turns);
  if (received !== null && received.runId !== appliedRunId) {
    setAppliedRunId(received.runId);
    setTitle(received.draft.title);
    setBody(received.draft.body);
    setBodyMode(BodyMode.PREVIEW);
  }
  const checklistCount: number = readChecklist(body).length;

  function changeBody(value: string): void {
    setBody(value);
    setBodyMode(BodyMode.EDIT);
  }

  function createIssue(): void {
    creation.mutate({ title: title.trim(), body: body });
  }

  return {
    title: title,
    changeTitle: setTitle,
    body: body,
    changeBody: changeBody,
    bodyMode: body.trim() === "" ? BodyMode.EDIT : bodyMode,
    changeBodyMode: setBodyMode,
    isReady: title.trim() !== "" && checklistCount > 0,
    checklistCount: checklistCount,
    receivedAt: received?.receivedAt ?? null,
    isBusy: isBusy,
    isCreatingIssue: creation.isPending,
    createdIssue: creation.data ?? null,
    createError: creation.error,
    createIssue: createIssue,
  };
}
