// 보고의 모양은 엔진의 review/review-contract.md 가 정한다

const FINDINGS_HEADING = /^##\s*지적\s*$/;
const NEXT_HEADING = /^##\s/; // 예: 「## 확인하지 못한 것」
const FINDING_LINE = /^\d+\.\s+(.+)$/; // 예: 「1. `a.ts:1` 문제」
const NOTHING = /^["“]?없음["”]?\.?$/; // 「없음」, 「"없음".」

export function isNothing(text: string): boolean {
  return NOTHING.test(text.trim());
}

// 로그에는 보고가 두 번 나오기도 해서 마지막 절을 읽는다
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
