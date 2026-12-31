import { CLAUDE_EFFORTS } from "@/config/claude";
import type { PromptChoice } from "@/features/prompt/types/prompt-choice";
import type { PromptOptions } from "@/features/prompt/types/prompt-options";

// 엔진의 shared/request-options.sh 와 dispatch/conversation.py 도 이 모양을 읽는다.
// 예: "\n\n<!-- claude-options model=opus effort=default skills=review,commit -->"
const OPTIONS_AT_END: RegExp = /\s*<!-- claude-options ([^\n]*) -->\s*$/;
// 엔진의 REQUEST_MODEL_PATTERN 과 같다. 예: opus, claude-opus-5-6
const MODEL_NAME: RegExp = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// 줄 맨 앞의 「/이름」. 뒤에 / 가 이어지는 파일 경로는 아니다. 예: "/review 이 PR 을 봐 줘"
const SKILL_CALL: RegExp = /^\/([A-Za-z0-9_-][A-Za-z0-9_.-]*)(?=\s|$)/gm;

export const FOLLOWS_SETTINGS: string = "default";
export const NO_CHOICE: PromptChoice = { model: "", effort: "" };

export function isModelName(text: string): boolean {
  return MODEL_NAME.test(text);
}

export function isEffort(text: string): boolean {
  return CLAUDE_EFFORTS.some((effort): boolean => effort.value === text);
}

// default 도 적어야 새 코멘트가 이슈에서 전에 고른 모델을 되돌릴 수 있다
export function addPromptOptions(text: string, options: PromptOptions): string {
  const parts: string[] = [`model=${options.model || FOLLOWS_SETTINGS}`, `effort=${options.effort || FOLLOWS_SETTINGS}`];
  if (options.skills.length > 0) {
    parts.push(`skills=${options.skills.join(",")}`);
  }
  return `${text}\n\n<!-- claude-options ${parts.join(" ")} -->`;
}

export function readPromptOptions(sent: string): { text: string; options: PromptOptions } {
  const match: RegExpExecArray | null = OPTIONS_AT_END.exec(sent);
  if (match === null) {
    return { text: sent, options: { ...NO_CHOICE, skills: [] } };
  }
  const pairs: [string, string][] = match[1].split(" ").map((part: string): [string, string] => {
    const [name, value = ""] = part.split("=");
    return [name, value === FOLLOWS_SETTINGS ? "" : value];
  });
  const values: Map<string, string> = new Map(pairs);
  const skills: string = values.get("skills") ?? "";
  return {
    text: sent.slice(0, match.index),
    options: {
      model: values.get("model") ?? "",
      effort: values.get("effort") ?? "",
      skills: skills === "" ? [] : skills.split(","),
    },
  };
}

// 목록을 아직 모르면(null) 적은 대로 센다. 없는 스킬은 엔진이 거른다
export function findCalledSkills(text: string, skillNames: readonly string[] | null): string[] {
  const calledNames: string[] = [...text.matchAll(SKILL_CALL)].map((match: RegExpExecArray): string => match[1]);
  const uniqueNames: string[] = [...new Set(calledNames)];
  return skillNames === null ? uniqueNames : uniqueNames.filter((name: string): boolean => skillNames.includes(name));
}

export function makeOptionsText(options: PromptOptions): string {
  const parts: string[] = options.skills.map((skill: string): string => `/${skill}`);
  const effort = CLAUDE_EFFORTS.find((item): boolean => item.value === options.effort);
  if (effort !== undefined) {
    parts.unshift(`노력 ${effort.name}`);
  }
  if (options.model !== "") {
    parts.unshift(options.model);
  }
  return parts.join(" · ");
}
