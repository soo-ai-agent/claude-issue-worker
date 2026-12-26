/** 완료 기준을 어디서 읽었는지입니다. 본문에 있으면 본문이 이미 보여 주므로 따로 그리지 않아요. */
export enum ChecklistSource {
  BODY = "body",
  COMMENT = "comment",
  NONE = "none",
}
