import { EngineLabel } from "@/config/engine";
import type { Issue, Label } from "@/types/github";

export function hasLabel(issue: Issue, name: EngineLabel): boolean {
  return issue.labels.some((label: Label): boolean => label.name === name);
}

// 쓰기 권한이 없는 토큰으로 이슈를 만들면 GitHub 이 라벨을 말없이 뺀다
export function hasClaudeLabel(issue: Issue): boolean {
  return hasLabel(issue, EngineLabel.CLAUDE);
}
