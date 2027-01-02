export interface ClaudeOption {
  value: string;
  name: string;
  help: string;
}

// claude CLI 의 --model, --effort 가 받는 값이다
export const CLAUDE_MODELS: ClaudeOption[] = [
  { value: "fable", name: "Fable", help: "가장 똑똑해요 (가장 비싸요)" },
  { value: "opus", name: "Opus", help: "꼼꼼해요 (느리고 비싸요)" },
  { value: "sonnet", name: "Sonnet", help: "품질과 속도가 고르게 좋아요" },
  { value: "haiku", name: "Haiku", help: "빠르고 싸요 (쉬운 일에 맞아요)" },
];

export const CLAUDE_EFFORTS: ClaudeOption[] = [
  { value: "low", name: "낮음", help: "빨리 끝내요" },
  { value: "medium", name: "보통", help: "속도와 꼼꼼함의 가운데예요" },
  { value: "high", name: "높음", help: "더 오래 생각해요" },
  { value: "xhigh", name: "아주 높음", help: "어려운 일에 맞아요" },
  { value: "max", name: "최대", help: "가장 오래 생각해요 (가장 많이 써요)" },
];

// 엔진의 shared/skills.sh 에 있는 REQUIRED_SKILLS 와 같아야 한다
export const REQUIRED_SKILLS: string[] = ["markdown-style"];
