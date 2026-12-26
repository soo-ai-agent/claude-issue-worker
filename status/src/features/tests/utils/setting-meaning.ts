// ponytail: 흔한 명령만 알아보고 모르는 명령은 「직접 적은 명령」으로 보여 준다

export interface CommandStep {
  readonly part: string;
  readonly meaning: string | null;
}

export interface PathMeaning {
  readonly pattern: string;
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

export function readCommandSteps(command: string): CommandStep[] {
  return command.split(/&&|;/).map((part: string): string => part.trim()).filter((part: string): boolean => part !== "").map((part: string): CommandStep => ({
    part: part,
    meaning: COMMAND_MEANINGS.find(([pattern]: readonly [RegExp, string]): boolean => pattern.test(part))?.[1] ?? null,
  }));
}

export function getPathMeaning(pattern: string): string {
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

export function readPathMeanings(paths: string): PathMeaning[] {
  return paths.split(/\s+/).filter((pattern: string): boolean => pattern !== "").map((pattern: string): PathMeaning => ({ pattern: pattern, meaning: getPathMeaning(pattern) }));
}
