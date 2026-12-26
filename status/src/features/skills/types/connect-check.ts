/** 고른 스킬 저장소를 확인한 결과입니다. 연결 카드의 알림 자리 하나에서 글만 바꿔 보여 줘요. */
export type ConnectCheck =
  // 알릴 것이 없다(고른 저장소가 없거나, 실패 문장을 따로 보여 준다)
  | { readonly kind: "none" }
  | { readonly kind: "checking" }
  // 없는 저장소이거나 지금 토큰이 볼 수 없다
  | { readonly kind: "unreadable" }
  // 아직 아무것도 올리지 않은 빈 저장소다
  | { readonly kind: "empty" }
  | { readonly kind: "searching" }
  // 이 버전에 스킬 폴더가 없다
  | { readonly kind: "noSkills" }
  | { readonly kind: "found"; readonly skillCount: number; readonly groupCount: number };
