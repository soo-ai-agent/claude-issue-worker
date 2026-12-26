// 테스터 설정 값이 무엇을 하는지 쉬운 말로 풀어 쓴다. 코드를 모르는 사람이 설정을 읽을 수 있게 한다.
// ponytail: 흔한 명령만 낱말로 알아본다. 모르는 명령은 「직접 적은 명령」으로만 알린다(뜻을 지어내지 않는다).

export interface CommandStep {
  // 명령의 한 토막. 저장소 설정에서 온 글이다
  readonly part: string;
  // 그 토막이 하는 일. 알아보지 못하면 null
  readonly meaning: string | null;
}

export interface PathMeaning {
  // 테스트 경로의 무늬 하나
  readonly pattern: string;
  // 그 무늬가 가리키는 파일
  readonly meaning: string;
}

const COMMAND_MEANINGS: readonly (readonly [RegExp, string])[] = [
  [/^npx playwright install\b/, "화면 테스트에 쓸 브라우저를 설치해요"],
  [/^npx playwright test\b/, "실제 브라우저로 화면을 눌러 보는 테스트를 돌려요"],
  [/^(npm (ci|install|i)|pnpm install|yarn( install)?)(\s|$)/, "테스트에 필요한 것을 설치해요"],
  [/^(python3?|\.venv\/bin\/python) -m pip install\b|^pip3? install\b/, "테스트에 필요한 것을 설치해요"],
  [/^(npm (run )?test|pnpm test|yarn test|node --test|npx (vitest|jest))(\s|$)/, "기본 테스트를 돌려요"],
  [/^(python3?|\.venv\/bin\/python)( -\w+)* -m (unittest|pytest)\b|^pytest\b/, "파이썬 테스트를 돌려요"],
  [/^npx tsc\b/, "코드에 틀린 곳이 없는지 검사해요"],
  [/^npm run build\b/, "제품이 실제로 만들어지는지 확인해요"],
  [/^mkdir\b/, "결과를 담을 폴더를 만들어요"],
];

/**
 * 검사 명령을 토막으로 나눠, 순서대로 무엇을 하는지 풀어 씁니다.
 *
 * @param command - 설정의 CLAUDE_TEST_COMMAND. `&&` 나 `;` 로 이은 토막마다 한 줄이 돼요.
 */
export function commandStepsOf(command: string): CommandStep[] {
  return command.split(/&&|;/).map((part: string): string => part.trim()).filter((part: string): boolean => part !== "").map((part: string): CommandStep => ({
    part: part,
    meaning: COMMAND_MEANINGS.find(([pattern]: readonly [RegExp, string]): boolean => pattern.test(part))?.[1] ?? null,
  }));
}

/**
 * 테스트 경로의 무늬 하나가 어떤 파일을 가리키는지 풀어 씁니다. 엔진의 `*` 는 폴더 구분(/)도 삼켜요.
 *
 * @param pattern - `tests/*`, `*.test.ts` 같은 무늬 하나.
 * @returns 「…」 뒤에 「만 고칠 수 있어요」를 이어 읽을 수 있는 말.
 */
export function pathMeaningOf(pattern: string): string {
  const folder: RegExpExecArray | null = /^(\*\/)?([^*]+)\/\*+$/.exec(pattern);
  if (folder !== null) {
    return `${folder[1] === undefined ? "" : "어디에 있든 "}${folder[2]} 폴더 안의 파일`;
  }
  const suffix: RegExpExecArray | null = /^\*([^*/]+)$/.exec(pattern);
  if (suffix !== null) {
    return `이름이 ${suffix[1]} 로 끝나는 파일`;
  }
  const middle: RegExpExecArray | null = /^\*([^*/]+)\*$/.exec(pattern);
  if (middle !== null) {
    return `이름에 ${middle[1]} 이 든 파일`;
  }
  const prefix: RegExpExecArray | null = /^(\*\/)?([^*/]+)\*([^*/]*)$/.exec(pattern);
  if (prefix !== null) {
    return `이름이 ${prefix[2]} 로 시작${prefix[3] === "" ? "하는" : `하고 ${prefix[3]} 로 끝나는`} 파일`;
  }
  return pattern.includes("*") ? `${pattern} 무늬에 맞는 파일` : `${pattern} 파일`;
}

/** 테스트 경로 전체를 무늬마다 풀어 씁니다. 띄어쓰기로 나눈 무늬마다 하나예요. */
export function pathMeaningsOf(paths: string): PathMeaning[] {
  return paths.split(/\s+/).filter((pattern: string): boolean => pattern !== "").map((pattern: string): PathMeaning => ({ pattern: pattern, meaning: pathMeaningOf(pattern) }));
}
