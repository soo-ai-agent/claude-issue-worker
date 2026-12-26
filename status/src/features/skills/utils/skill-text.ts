import { splitFrontmatter } from "@/utils/frontmatter";

/** SKILL.md 를 머리말(맨 위 --- 줄부터 닫는 --- 줄까지)과 본문으로 가른 것입니다. 머리말이 없는 파일이면 head 는 빈 글자예요. */
export interface SkillTextParts {
  readonly head: string;
  readonly body: string;
}

/** SKILL.md 원문을 머리말과 본문으로 가릅니다. 둘을 그대로 이으면 원문이 됩니다. */
export function splitSkillText(text: string): SkillTextParts {
  const body: string = splitFrontmatter(text).body;
  return { head: text.slice(0, text.length - body.length), body: body };
}

/** 고친 머리말과 본문을 한 파일로 잇습니다. 머리말 칸 끝의 줄바꿈을 지워도 닫는 --- 줄과 본문 첫 줄이 한 줄로 붙지 않게 합니다. */
export function joinSkillText(head: string, body: string): string {
  return (head === "" || head.endsWith("\n") ? head : `${head}\n`) + body;
}
