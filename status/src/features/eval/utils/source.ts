import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";

const LATEST_PARAM: string = "latest";
const PULL_PARAM: RegExp = /^pr-(\d+)$/;
// 주소창에서 온 값으로 경로를 만들므로, 커밋은 16진수만 받는다
const COMMIT_PARAM: RegExp = /^[0-9a-f]{7,40}$/;

/** 주소의 candidate, baseline 값을 읽습니다. 모르는 모양이면 null 입니다. */
export function sourceOf(param: string | null): EvalSource | null {
  if (param === LATEST_PARAM) {
    return { kind: EvalSourceKind.LATEST };
  }
  const pull: RegExpExecArray | null = PULL_PARAM.exec(param ?? "");
  if (pull !== null) {
    return { kind: EvalSourceKind.PULL, number: Number(pull[1]) };
  }
  return param !== null && COMMIT_PARAM.test(param) ? { kind: EvalSourceKind.COMMIT, sha: param } : null;
}

export function sourceParamOf(source: EvalSource): string {
  switch (source.kind) {
    case EvalSourceKind.LATEST:
      return LATEST_PARAM;
    case EvalSourceKind.PULL:
      return `pr-${source.number}`;
    case EvalSourceKind.COMMIT:
      return source.sha;
  }
}

/** 기록 브랜치에서 결과 파일의 경로입니다. 엔진의 eval/eval 이 이 경로에 씁니다. */
export function resultPathOf(skill: string, source: EvalSource): string {
  switch (source.kind) {
    case EvalSourceKind.LATEST:
      return `results/${skill}/latest.json`;
    case EvalSourceKind.PULL:
      return `results/${skill}/pr/${source.number}.json`;
    case EvalSourceKind.COMMIT:
      return `results/${skill}/${source.sha}.json`;
  }
}

/** 화면에 적는 이름입니다. */
export function sourceLabelOf(source: EvalSource, sha: string): string {
  return source.kind === EvalSourceKind.PULL ? `PR #${source.number}` : sha.slice(0, 7);
}
