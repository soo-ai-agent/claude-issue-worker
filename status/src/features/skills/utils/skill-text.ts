import { splitFrontmatter } from "@/utils/frontmatter";

export interface SkillTextParts {
  readonly head: string;
  readonly body: string;
}

export function splitSkillText(text: string): SkillTextParts {
  const body: string = splitFrontmatter(text).body;
  return { head: text.slice(0, text.length - body.length), body: body };
}

export function joinSkillText(head: string, body: string): string {
  return (head === "" || head.endsWith("\n") ? head : `${head}\n`) + body;
}
