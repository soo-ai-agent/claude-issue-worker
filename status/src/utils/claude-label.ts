import { EngineLabel } from "@/config/engine";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";

/** 이슈에 claude 라벨이 붙었는지 돌려줍니다. 쓰기 권한이 없는 토큰으로 만든 이슈는 GitHub 이 라벨을 말없이 뺍니다. */
export function hasClaudeLabel(issue: Issue): boolean {
  return issue.labels.some((label: Label) => label.name === EngineLabel.CLAUDE);
}
