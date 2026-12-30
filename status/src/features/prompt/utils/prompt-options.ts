// 사람이 고른 모델, 노력, 스킬을 보낼 글의 맨 끝 줄에 붙이고, 보낸 글에서 다시 읽는다.
// 엔진의 shared/request-options.sh 와 dispatch/conversation.py 가 같은 모양을 읽는다
import { CLAUDE_EFFORTS } from "@/config/claude";
import type { PromptChoice, PromptOptions } from "@/features/prompt/types";

// 예: "\n\n<!-- claude-options model=opus effort=default skills=review,commit -->"
const OPTIONS_AT_END = /\s*<!-- claude-options ([^\n]*) -->\s*$/;
// 엔진의 REQUEST_MODEL_PATTERN 과 같다. 예: opus, claude-opus-5-6
const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// 줄 맨 앞의 「/이름」. 뒤에 / 가 이어지는 파일 경로는 아니다. 예: "/review 이 PR 을 봐 줘"
const SKILL_CALL = /^\/([A-Za-z0-9_-][A-Za-z0-9_.-]*)(?=\s|$)/gm;

const FOLLOWS_SETTINGS = "default";
export const NO_CHOICE: PromptChoice = { model: "", effort: "" };

export function isModelName(text: string): boolean {
  return MODEL_NAME.test(text);
}

export function isEffort(text: string): boolean {
  return CLAUDE_EFFORTS.some((effort) => effort.value === text);
}

// 고르지 않은 것도 default 로 적는다. 그래야 새 코멘트가 이슈에서 전에 고른 모델을 되돌릴 수 있다
export function addPromptOptions(text: string, options: PromptOptions): string {
  const parts = [
    `model=${options.model || FOLLOWS_SETTINGS}`,
    `effort=${options.effort || FOLLOWS_SETTINGS}`,
  ];
  if (options.skills.length > 0) {
    parts.push(`skills=${options.skills.join(",")}`);
  }
  return `${text}\n\n<!-- claude-options ${parts.join(" ")} -->`;
}

// 보낸 글을 사람이 쓴 글과 고른 것으로 나눈다
export function readPromptOptions(sent: string): { text: string; options: PromptOptions } {
  const match = OPTIONS_AT_END.exec(sent);
  if (match === null) {
    return { text: sent, options: { ...NO_CHOICE, skills: [] } };
  }
  const pairs = match[1].split(" ").map((part): [string, string] => {
    const [name, value = ""] = part.split("=");
    return [name, value === FOLLOWS_SETTINGS ? "" : value];
  });
  const values = new Map(pairs);
  const skills = values.get("skills") ?? "";
  return {
    text: sent.slice(0, match.index),
    options: {
      model: values.get("model") ?? "",
      effort: values.get("effort") ?? "",
      skills: skills === "" ? [] : skills.split(","),
    },
  };
}

// 글에서 부른 스킬. 있는 스킬만 세되, 목록을 아직 모르면(null) 적은 대로 센다. 없는 스킬은 엔진이 거른다
export function findCalledSkills(text: string, skillNames: string[] | null): string[] {
  const calledNames = [...text.matchAll(SKILL_CALL)].map((match) => match[1]);
  const uniqueNames = [...new Set(calledNames)];
  return skillNames === null
    ? uniqueNames
    : uniqueNames.filter((name) => skillNames.includes(name));
}

// 보낸 말 곁에 적을 글. 예: "opus · 노력 높음 · /review". 고른 것이 없으면 빈 글
export function describeOptions(options: PromptOptions): string {
  const parts = options.skills.map((skill) => `/${skill}`);
  const effort = CLAUDE_EFFORTS.find((item) => item.value === options.effort);
  if (effort !== undefined) {
    parts.unshift(`노력 ${effort.name}`);
  }
  if (options.model !== "") {
    parts.unshift(options.model);
  }
  return parts.join(" · ");
}
