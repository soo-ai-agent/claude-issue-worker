// 프롬프트를 읽고 일하는 쪽. 기본 모델과 늘 싣는 스킬이 저마다 다르다
export enum PromptReader {
  // 새 이슈의 대화와 「대화로 작업」
  CHAT = "chat",
  // 이슈 본문과 코멘트를 읽는 일꾼
  WORKER = "worker",
}

// 사람이 고른 모델과 노력. 빈 글이면 설정을 따른다
export interface PromptChoice {
  model: string;
  effort: string;
}

export interface PromptOptions extends PromptChoice {
  // 글에 「/이름」으로 적은 스킬
  skills: string[];
}

export enum CommandName {
  MODEL = "model",
  EFFORT = "effort",
  SKILLS = "skills",
  CLEAR = "clear",
}

// / 를 쳤을 때 뜨는 목록의 한 줄
export interface SlashItem {
  name: string;
  description: string;
  // 대시보드가 바로 하는 명령이면 그 이름, Claude 에게 보내는 스킬이면 null
  command: CommandName | null;
}
