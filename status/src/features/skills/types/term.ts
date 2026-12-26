import type { DetectRule } from "@/features/skills/types/detect-rule";

export interface Term {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  // 상위 용어. kotlin-spring 은 spring, kotlin 의 하위라서 그 스킬도 받는다
  readonly isA: readonly string[];
  // 같은 뜻의 다른 이름. applies-to 에 쓰면 검사가 본 이름을 알려 준다
  readonly aliases: readonly string[];
  // 모든 프로젝트에 늘 붙는 용어(common 같은)
  readonly always: boolean;
  // 없으면 사람이 골라야 하는 용어(문서 작성 같은)
  readonly detect: DetectRule | null;
}
