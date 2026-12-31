import { splitFrontmatter } from "@/utils/frontmatter";

interface SkillTextParts {
  head: string;
  body: string;
}

export function splitSkillText(text: string): SkillTextParts {
  const body = splitFrontmatter(text).body;
  return { head: text.slice(0, text.length - body.length), body };
}

export function joinSkillText(head: string, body: string): string {
  const isJoined = head === "" || body === "" || head.endsWith("\n");
  return isJoined ? head + body : `${head}\n${body}`;
}
