import { useState } from "react";

import { useFileDraft } from "@/features/dashboard/hooks/use-file-draft";
import { BodyMode } from "@/features/dashboard/types/body-mode";
import type { DraftEditorView } from "@/features/dashboard/types/draft-editor-view";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { findLastDraft } from "@/features/dashboard/utils/issue-draft";
import type { Turn } from "@/types/turn";

export function useDraftEditor(threadId: string, turns: readonly Turn[], isBusy: boolean): DraftEditorView {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [bodyMode, setBodyMode] = useState<BodyMode>(BodyMode.PREVIEW);
  const [appliedRunId, setAppliedRunId] = useState(0);
  const creation = useFileDraft(threadId);

  const received = findLastDraft(turns);
  if (received !== null && received.runId !== appliedRunId) {
    setAppliedRunId(received.runId);
    setTitle(received.draft.title);
    setBody(received.draft.body);
    setBodyMode(BodyMode.PREVIEW);
  }
  const checklistCount = readChecklist(body).length;

  function changeBody(value: string) {
    setBody(value);
    setBodyMode(BodyMode.EDIT);
  }

  function createIssue() {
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
