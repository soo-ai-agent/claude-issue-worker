import { splitPatterns } from "@/features/tests/utils/test-paths";

// ponytail: 흔한 명령만 알아보고 모르는 명령은 「직접 적은 명령」으로 보여 준다

export interface CommandStep {
  part: string;
  meaning: string;
}

export interface PathMeaning {
  pattern: string;
  meaning: string;
}

interface CommandMeaning {
  command: RegExp;
  meaning: string;
}

const COMMAND_MEANINGS: CommandMeaning[] = [
  { command: /^npx playwright install\b/, meaning: "화면 테스트에 쓸 브라우저를 설치해요" },
  {
    command: /^npx playwright test\b/,
    meaning: "실제 브라우저로 화면을 눌러 보는 테스트를 돌려요",
  },
  {
    command: /^(npm (ci|install|i)|pnpm install|yarn( install)?)(\s|$)/,
    meaning: "테스트에 필요한 것을 설치해요",
  },
  {
    command: /^(python3?|\.venv\/bin\/python) -m pip install\b|^pip3? install\b/,
    meaning: "테스트에 필요한 것을 설치해요",
  },
  {
    command: /^(npm (run )?test|pnpm test|yarn test|node --test|npx (vitest|jest))(\s|$)/,
    meaning: "기본 테스트를 돌려요",
  },
  {
    command: /^(python3?|\.venv\/bin\/python)( -\w+)* -m (unittest|pytest)\b|^pytest\b/,
    meaning: "파이썬 테스트를 돌려요",
  },
  { command: /^npx tsc\b/, meaning: "코드에 틀린 곳이 없는지 검사해요" },
  { command: /^npm run build\b/, meaning: "제품이 실제로 만들어지는지 확인해요" },
  { command: /^mkdir\b/, meaning: "결과를 담을 폴더를 만들어요" },
];

// 예: npm ci && npm test
const COMMAND_JOINER: RegExp = /&&|;/;

export function readCommandSteps(command: string): CommandStep[] {
  const parts: string[] = command.split(COMMAND_JOINER).map((part: string): string => part.trim());
  const commands: string[] = parts.filter((part: string): boolean => part !== "");
  return commands.map((part: string): CommandStep => ({ part, meaning: findCommandMeaning(part) }));
}

function findCommandMeaning(part: string): string {
  const found: CommandMeaning | undefined = COMMAND_MEANINGS.find(({ command }: CommandMeaning): boolean => command.test(part));
  return found?.meaning ?? "직접 적은 명령을 돌려요";
}

export function readPathMeanings(paths: string): PathMeaning[] {
  return splitPatterns(paths).map((pattern: string): PathMeaning => ({ pattern, meaning: getPathMeaning(pattern) }));
}

// 앞에서부터 견준다
const PATH_MEANINGS: [RegExp, string][] = [
  // 예: */__tests__/*
  [/^\*\/([^*]+)\/\*+$/, "어디에 있든 $1 폴더 안의 파일"],
  // 예: tests/*
  [/^([^*]+)\/\*+$/, "$1 폴더 안의 파일"],
  // 예: *.test.ts
  [/^\*([^*/]+)$/, "이름이 $1 로 끝나는 파일"],
  // 예: *.test.*
  [/^\*([^*/]+)\*$/, "이름에 $1 이 든 파일"],
  // 예: test_*
  [/^(?:\*\/)?([^*/]+)\*$/, "이름이 $1 로 시작하는 파일"],
  // 예: test_*.py
  [/^(?:\*\/)?([^*/]+)\*([^*/]+)$/, "이름이 $1 로 시작하고 $2 로 끝나는 파일"],
  // 예: a/*/b*c
  [/^.*\*.*$/, "$& 무늬에 맞는 파일"],
];

export function getPathMeaning(pattern: string): string {
  const found: [RegExp, string] | undefined = PATH_MEANINGS.find(([shape]: [RegExp, string]): boolean => shape.test(pattern));
  return found === undefined ? `${pattern} 파일` : pattern.replace(...found);
}
