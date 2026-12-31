import { REQUIRED_SKILLS } from "@/config/claude";
import { splitNames } from "@/features/skills/utils/shared-skills";
import {
  AgentPart,
  type SharedSkill,
  SkillAction,
  type SkillChange,
} from "@/features/skills/types";

interface AgentPartInfo {
  setting: string;
  name: string;
  when: string;
  helpfulWords: string[];
}

const CODING_WORDS = ["coding", "commit", "convention", "conventions", "refactor"];

export const AGENT_PARTS: Record<AgentPart, AgentPartInfo> = {
  [AgentPart.ISSUE]: {
    setting: "CLAUDE_ISSUE_SKILLS",
    name: "새 이슈",
    when: "「새 이슈」에서 Claude 와 이슈 초안을 쓸 때 읽어요.",
    helpfulWords: ["issue", "spec", "specification", "requirement", "prd", "story", "epic"],
  },
  [AgentPart.CHAT]: {
    setting: "CLAUDE_WORKSPACE_SKILLS",
    name: "대화로 작업",
    when: "「대화로 작업」에서 보낸 요청을 처리할 때 읽어요.",
    helpfulWords: CODING_WORDS,
  },
  [AgentPart.WORK]: {
    setting: "CLAUDE_WORK_SKILLS",
    name: "일꾼",
    when: "이슈를 맡아 코드를 고칠 때 읽어요. 이슈의 코멘트와 코드 수정 요청도 일꾼이 받아요.",
    helpfulWords: CODING_WORDS,
  },
  [AgentPart.TEST]: {
    setting: "CLAUDE_TEST_SKILLS",
    name: "테스터",
    when: "일꾼이 고친 코드에 테스트를 더하고 돌려 볼 때 읽어요.",
    helpfulWords: ["test", "tests", "testing", "tdd", "e2e", "qa"],
  },
  [AgentPart.REVIEW]: {
    setting: "CLAUDE_REVIEW_SKILLS",
    name: "리뷰어",
    when: "PR 을 읽고 고칠 점을 짚을 때 읽어요.",
    helpfulWords: ["review", "reviewer", "audit", "security"],
  },
};

export function findPartsUsingSkill(values: Record<string, string>, name: string): string[] {
  const parts = Object.values(AGENT_PARTS);
  const usingParts = parts.filter(({ setting }) => splitNames(values[setting]).includes(name));
  return usingParts.map((part) => part.name);
}

export function getChosenNames(savedText: string | undefined): string[] {
  return splitNames(savedText).filter((name) => !REQUIRED_SKILLS.includes(name));
}

// ponytail: 이름의 낱말만 본다. 설명에는 「리뷰할 때도 쓴다」처럼 여러 일이 함께 적혀 모두 걸린다
export function isHelpfulSkill(name: string, part: AgentPart): boolean {
  const words = name.toLowerCase().split(/[-_.]/);
  return words.some((word) => AGENT_PARTS[part].helpfulWords.includes(word));
}

export function makeConnectionSettings(
  repo: string,
  ref: string,
  groups: string[],
): Record<string, string> {
  const isOff = repo === "";
  return {
    CLAUDE_SKILLS_REPO: repo,
    CLAUDE_SKILLS_REF: isOff ? "" : ref,
    CLAUDE_SKILLS_GROUPS: isOff ? "" : groups.join(","),
  };
}

export function makeDeleteChange(repo: string, skill: SharedSkill): SkillChange {
  return { repo, action: SkillAction.DELETE, group: skill.group, name: skill.name, files: [] };
}
