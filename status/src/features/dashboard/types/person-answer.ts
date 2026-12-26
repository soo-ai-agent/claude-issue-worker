import type { PersonAction } from "@/features/dashboard/utils/person-action";

/** 사람이 고를 수 있는 답 하나입니다. 버튼 위에 언제 고르나, 버튼에 누르면 하는 일을 적어요. */
export interface PersonAnswer {
  // 언제 고르나. 예: "괜찮아요"
  readonly when: string;
  // 누르면 하는 일. 이슈 목록의 좁은 칸은 이것만 쓴다. 예: "병합하러 가기"
  readonly does: string;
  readonly action: PersonAction;
  // 버튼 아래 설명. 없으면 동작마다 정한 설명을 쓴다
  readonly note?: string;
}
