// ponytail: 흔한 명령만 알아보고 모르는 명령은 「직접 적은 명령」으로 보여 준다

export interface CommandStep {
  readonly part: string;
  readonly meaning: string | null;
}

export interface PathMeaning {
  readonly pattern: string;
  readonly meaning: string;
}

interface CommandMeaning {
  readonly command: RegExp;
  readonly meaning: string;
}

const COMMAND_MEANINGS: readonly CommandMeaning[] = [
  { command: /^npx playwright install\b/, meaning: "화면 테스트에 쓸 브라우저를 설치해요" },
  { command: /^npx playwright test\b/, meaning: "실제 브라우저로 화면을 눌러 보는 테스트를 돌려요" },
  { command: /^(npm (ci|install|i)|pnpm install|yarn( install)?)(\s|$)/, meaning: "테스트에 필요한 것을 설치해요" },
  { command: /^(python3?|\.venv\/bin\/python) -m pip install\b|^pip3? install\b/, meaning: "테스트에 필요한 것을 설치해요" },
  { command: /^(npm (run )?test|pnpm test|yarn test|node --test|npx (vitest|jest))(\s|$)/, meaning: "기본 테스트를 돌려요" },
  { command: /^(python3?|\.venv\/bin\/python)( -\w+)* -m (unittest|pytest)\b|^pytest\b/, meaning: "파이썬 테스트를 돌려요" },
  { command: /^npx tsc\b/, meaning: "코드에 틀린 곳이 없는지 검사해요" },
  { command: /^npm run build\b/, meaning: "제품이 실제로 만들어지는지 확인해요" },
  { command: /^mkdir\b/, meaning: "결과를 담을 폴더를 만들어요" },
];

const FOLDER_PATTERN: RegExp = /^(?:\*\/)?([^*]+)\/\*+$/;
const ENDING_PATTERN: RegExp = /^\*([^*/]+)$/;
const MIDDLE_PATTERN: RegExp = /^\*([^*/]+)\*$/;
const BEGINNING_PATTERN: RegExp = /^(?:\*\/)?([^*/]+)\*([^*/]*)$/;

function findCommandMeaning(part: string): string | null {
  return COMMAND_MEANINGS.find(({ command }: CommandMeaning): boolean => command.test(part))?.meaning ?? null;
}

export function readCommandSteps(command: string): CommandStep[] {
  const parts: string[] = command.split(/&&|;/).map((part: string): string => part.trim()).filter(Boolean);
  return parts.map((part: string): CommandStep => ({ part: part, meaning: findCommandMeaning(part) }));
}

export function getPathMeaning(pattern: string): string {
  const folder: RegExpExecArray | null = FOLDER_PATTERN.exec(pattern);
  if (folder !== null) {
    return `${pattern.startsWith("*/") ? "어디에 있든 " : ""}${folder[1]} 폴더 안의 파일`;
  }
  const ending: RegExpExecArray | null = ENDING_PATTERN.exec(pattern);
  if (ending !== null) {
    return `이름이 ${ending[1]} 로 끝나는 파일`;
  }
  const middle: RegExpExecArray | null = MIDDLE_PATTERN.exec(pattern);
  if (middle !== null) {
    return `이름에 ${middle[1]} 이 든 파일`;
  }
  const beginning: RegExpExecArray | null = BEGINNING_PATTERN.exec(pattern);
  if (beginning !== null) {
    const [, start, end]: string[] = beginning;
    return end === "" ? `이름이 ${start} 로 시작하는 파일` : `이름이 ${start} 로 시작하고 ${end} 로 끝나는 파일`;
  }
  return pattern.includes("*") ? `${pattern} 무늬에 맞는 파일` : `${pattern} 파일`;
}

export function readPathMeanings(paths: string): PathMeaning[] {
  const patterns: string[] = paths.split(/\s+/).filter(Boolean);
  return patterns.map((pattern: string): PathMeaning => ({ pattern: pattern, meaning: getPathMeaning(pattern) }));
}
