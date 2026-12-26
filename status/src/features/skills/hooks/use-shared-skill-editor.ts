import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { type ChangeSharedSkill, useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useGetSkillText } from "@/features/skills/hooks/use-get-skill-text";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";
import { SkillAction } from "@/features/skills/types/skill-action";
import { joinSkillText, type SkillTextParts, splitSkillText } from "@/features/skills/utils/skill-text";
import type { TextFile } from "@/lib/github/contents";

export interface SharedSkillEditorData {
  readonly status: "success";
  readonly hasHead: boolean;
  readonly headLineCount: number;
  readonly head: string;
  readonly body: string;
  readonly changeHead: (head: string) => void;
  readonly changeBody: (body: string) => void;
  readonly isChanged: boolean;
  readonly state: SkillPullState;
  readonly submit: () => void;
}

export type SharedSkillEditorView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | SharedSkillEditorData;

export function useSharedSkillEditor(repo: string, defaultBranch: string, skill: SharedSkill): SharedSkillEditorView {
  const path: string = `${skill.path}/SKILL.md`;
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(repo, defaultBranch, path);
  const changing: ChangeSharedSkill = useChangeSharedSkill();
  // 마크다운 미리보기가 머리말을 큰 제목으로 그려서 본문과 따로 고친다
  const [editedHead, setEditedHead] = useState<string | null>(null);
  const [editedBody, setEditedBody] = useState<string | null>(null);

  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isLoadingError) {
    return { status: "error", error: textQuery.error };
  }
  const original: string = textQuery.data?.text ?? "";
  const parts: SkillTextParts = splitSkillText(original);
  const head: string = editedHead ?? parts.head;
  const body: string = editedBody ?? parts.body;
  const current: string = joinSkillText(head, body);

  const submit: () => void = (): void => {
    changing.openPull({ repo: repo, action: SkillAction.UPDATE, group: skill.group, name: skill.name, files: [{ path: path, text: current }] });
  };

  return {
    status: "success",
    hasHead: parts.head !== "",
    headLineCount: parts.head.split("\n").length,
    head: head,
    body: body,
    changeHead: setEditedHead,
    changeBody: setEditedBody,
    isChanged: current !== original,
    state: changing.state,
    submit: submit,
  };
}
