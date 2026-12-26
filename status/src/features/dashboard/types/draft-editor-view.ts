import type { BodyMode } from "@/features/dashboard/types/body-mode";
import type { Issue } from "@/types/github/issue";

/** 새 이슈 화면의 오른쪽(이슈 초안)이 그릴 값과 부를 함수입니다. */
export interface DraftEditorView {
  readonly title: string;
  readonly changeTitle: (title: string) => void;
  readonly body: string;
  readonly changeBody: (body: string) => void;
  readonly bodyMode: BodyMode;
  readonly changeBodyMode: (mode: BodyMode) => void;
  // 완료 기준이 있어 맡길 수 있는 초안이다
  readonly isReady: boolean;
  readonly checklistCount: number;
  // Claude 의 초안을 받은 때. 받은 적이 없으면 null
  readonly receivedAt: string | null;
  readonly isBusy: boolean;
  readonly isFiling: boolean;
  // 만든 이슈. 아직 만들지 않았으면 null
  readonly filedIssue: Issue | null;
  readonly fileError: Error | null;
  readonly file: () => void;
}
