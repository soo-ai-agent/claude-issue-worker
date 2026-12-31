import { splitFrontmatter } from "@/utils/frontmatter";

export interface SkillTextParts {
  head: string;
  body: string;
}

export function splitSkillText(text: string): SkillTextParts {
  const body: string = splitFrontmatter(text).body;
  return { head: text.slice(0, text.length - body.length), body };
}

export function joinSkillText(head: string, body: string): string {
  const isJoined: boolean = head === "" || body === "" || head.endsWith("\n");
  return isJoined ? head + body : `${head}\n${body}`;
}
