// 리뷰어의 보고에서 지적을 읽는다. 로그 요약과 이슈 화면이 같은 수를 보이도록 함께 쓴다.
// 보고의 모양은 엔진의 review/review-contract.md 가 정한다.

const FINDINGS_HEADING = /^##\s*지적\s*$/;
const NEXT_HEADING = /^##\s/; // 「## 확인하지 못한 것」처럼 다음 절이 시작되는 줄
const FINDING_LINE = /^\d+\.\s+(.+)$/; // 「1. `a.ts:1` 문제」. 「- 」 줄은 덧붙인 설명이라 지적이 아니다
const NOTHING = /^["“]?없음["”]?\.?$/; // 「없음」, 「"없음".」

export function isNothing(text: string): boolean {
  return NOTHING.test(text.trim());
}

// 「## 지적」 절이 없으면 null 이다. 로그에는 보고가 두 번 나오기도 해서 마지막 절을 읽는다
export function readReviewFindings(lines: string[]): string[] | null {
  const headingIndex = lines.findLastIndex((line) => FINDINGS_HEADING.test(line));
  if (headingIndex === -1) {
    return null;
  }

  const findings: string[] = [];
  const linesBelow = lines.slice(headingIndex + 1).filter((line) => line.trim() !== "");
  for (const line of linesBelow) {
    if (NEXT_HEADING.test(line) || isNothing(line)) {
      break;
    }
    const finding = FINDING_LINE.exec(line)?.[1].trim();
    if (finding !== undefined && !isNothing(finding)) {
      findings.push(finding);
    }
  }
  return findings;
}
