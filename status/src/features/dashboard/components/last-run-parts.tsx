// 마지막 실행을 가운뎃점으로 이어 적는다. 예: 리뷰어 · PR #4 · 성공 · 5분 전
export function LastRunParts({ parts }: { parts: string[] }) {
  return parts.map((part, index) => (
    <span key={part}>
      {index > 0 && " · "}
      <span className="data">{part}</span>
    </span>
  ));
}
