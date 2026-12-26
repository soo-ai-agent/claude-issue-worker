import type { Label } from "@/types/github/label";
import type { Milestone } from "@/types/github/milestone";

export interface Issue {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly html_url: string;
  // 본문을 비워 만든 이슈는 GitHub 이 null 로 보낸다
  readonly body: string | null;
  readonly labels: readonly Label[];
  // 마일스톤이 없으면 null. 시험용 가짜 이슈는 비워 둘 수 있게 선택으로 둔다
  readonly milestone?: Milestone | null;
}
