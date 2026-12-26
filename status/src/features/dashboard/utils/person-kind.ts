import { PersonKind } from "@/features/dashboard/types/person-kind";
import { StatusTone } from "@/types/status-tone";

/** 부탁의 종류를 알리는 배지입니다. 색만으로 가리지 않게 글자를 함께 둬요. */
export const PERSON_KIND_BADGE: Record<PersonKind, { readonly tone: StatusTone; readonly label: string }> = {
  [PersonKind.DECIDE]: { tone: StatusTone.WAITING, label: "결정 필요" },
  [PersonKind.ANSWER]: { tone: StatusTone.WAITING, label: "답 필요" },
  [PersonKind.DO]: { tone: StatusTone.WAITING, label: "직접 할 일" },
  [PersonKind.WAIT]: { tone: StatusTone.IDLE, label: "할 일 없음" },
};
