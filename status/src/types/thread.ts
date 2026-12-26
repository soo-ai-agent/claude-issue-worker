import type { Turn } from "@/types/turn";

export interface Thread {
  readonly id: string;
  readonly title: string;
  readonly turns: readonly Turn[];
  // 이슈 초안 대화로 만든 이슈 번호. 대시보드가 적고, 역할은 기록을 쓸 때 그대로 둔다
  readonly issue?: number;
}
