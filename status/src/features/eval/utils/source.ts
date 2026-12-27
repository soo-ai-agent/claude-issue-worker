// 견줄 결과를 고르는 값. 기본 브랜치의 최신 결과, 어느 커밋의 결과, 어느 PR 의 결과 가운데 하나다
// 주소에는 「latest」, 「50bbf2f」, 「pr-12」로 적는다
import { type EvalSource, EvalSourceKind } from "@/features/eval/types";

const LATEST_PARAM = "latest";
const PULL_PARAM = /^pr-(\d+)$/;
// 주소창의 값이 파일 경로가 되므로 커밋은 16진수만 받는다
const COMMIT_PARAM = /^[0-9a-f]{7,40}$/;

export function readSource(param: string | null): EvalSource | null {
  if (param === null) {
    return null;
  }
  if (param === LATEST_PARAM) {
    return { kind: EvalSourceKind.LATEST };
  }
  const pull = PULL_PARAM.exec(param);
  if (pull !== null) {
    return { kind: EvalSourceKind.PULL, number: Number(pull[1]) };
  }
  return COMMIT_PARAM.test(param) ? { kind: EvalSourceKind.COMMIT, sha: param } : null;
}

export function getSourceParam(source: EvalSource): string {
  switch (source.kind) {
    case EvalSourceKind.LATEST:
      return LATEST_PARAM;
    case EvalSourceKind.PULL:
      return `pr-${source.number}`;
    case EvalSourceKind.COMMIT:
      return source.sha;
  }
}

// 엔진의 eval/eval 이 결과를 쓰는 경로라 바꾸면 결과를 찾지 못한다
export function getResultPath(skill: string, source: EvalSource): string {
  switch (source.kind) {
    case EvalSourceKind.LATEST:
      return `results/${skill}/latest.json`;
    case EvalSourceKind.PULL:
      return `results/${skill}/pr/${source.number}.json`;
    case EvalSourceKind.COMMIT:
      return `results/${skill}/${source.sha}.json`;
  }
}

export function getSourceLabel(source: EvalSource, sha: string): string {
  return source.kind === EvalSourceKind.PULL ? `PR #${source.number}` : sha.slice(0, 7);
}
