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
  // 머리말이 없는 파일에는 머리말 칸을 두지 않는다
  readonly hasHead: boolean;
  // 머리말 칸의 줄 수는 고치기 전 머리말의 줄 수로 정한다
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

/** 기본 브랜치의 SKILL.md 를 읽어 머리말과 본문을 따로 고치고, 고친 글을 PR 로 올립니다. */
export function useSharedSkillEditor(repo: string, defaultBranch: string, skill: SharedSkill): SharedSkillEditorView {
  const path: string = `${skill.path}/SKILL.md`;
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(repo, defaultBranch, path);
  const changing: ChangeSharedSkill = useChangeSharedSkill();
  // 머리말(--- 사이)과 본문을 따로 고친다. 마크다운 미리보기는 머리말을 큰 제목 한 덩어리로 그리기 때문이다. 고치기 전에는 null
  const [editedHead, setEditedHead] = useState<string | null>(null);
  const [editedBody, setEditedBody] = useState<string | null>(null);

  // 아직 받는 중이다
  if (textQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (textQuery.isLoadingError) {
    return { status: "error", error: textQuery.error };
  }
  const original: string = textQuery.data?.text ?? "";
  const parts: SkillTextParts = splitSkillText(original);
  const head: string = editedHead ?? parts.head;
  const body: string = editedBody ?? parts.body;
  const current: string = joinSkillText(head, body);

  const submit: () => void = (): void => {
    changing.open({ repo: repo, action: SkillAction.UPDATE, group: skill.group, name: skill.name, files: [{ path: path, text: current }] });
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
