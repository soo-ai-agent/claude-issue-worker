import { useState } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useGetSkillText } from "@/features/skills/hooks/use-get-skill-text";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";
import { makeUpdateChange } from "@/features/skills/utils/skill-settings";
import { joinSkillText, splitSkillText } from "@/features/skills/utils/skill-text";

export interface SharedSkillEditorData {
  status: "success";
  hasHead: boolean;
  headLineCount: number;
  head: string;
  body: string;
  changeHead: (head: string) => void;
  changeBody: (body: string) => void;
  isChanged: boolean;
  state: SkillPullState;
  submit: () => void;
}

export type SharedSkillEditorView =
  { status: "pending" } | { status: "error"; error: Error } | SharedSkillEditorData;

export function useSharedSkillEditor(
  repo: string,
  defaultBranch: string,
  skill: SharedSkill,
): SharedSkillEditorView {
  const textQuery = useGetSkillText(repo, defaultBranch, `${skill.path}/SKILL.md`);
  const changing = useChangeSharedSkill();
  // 마크다운 미리보기가 머리말을 큰 제목으로 그려서 본문과 따로 고친다
  const [editedHead, setEditedHead] = useState<string | null>(null);
  const [editedBody, setEditedBody] = useState<string | null>(null);

  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isLoadingError) {
    return { status: "error", error: textQuery.error };
  }
  const original = textQuery.data?.text ?? "";
  const parts = splitSkillText(original);
  const head = editedHead ?? parts.head;
  const body = editedBody ?? parts.body;
  const current = joinSkillText(head, body);

  const submit: () => void = () => {
    changing.openPull(makeUpdateChange(repo, skill, current));
  };

  return {
    status: "success",
    hasHead: parts.head !== "",
    headLineCount: parts.head.split("\n").length,
    head,
    body,
    changeHead: setEditedHead,
    changeBody: setEditedBody,
    isChanged: current !== original,
    state: changing.state,
    submit,
  };
}
