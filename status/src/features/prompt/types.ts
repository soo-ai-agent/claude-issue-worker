export enum PromptReader {
  CHAT = "chat",
  WORKER = "worker",
}

export interface PromptChoice {
  model: string;
  effort: string;
}

export interface PromptOptions extends PromptChoice {
  skills: string[];
}

export enum CommandName {
  MODEL = "model",
  EFFORT = "effort",
  SKILLS = "skills",
  CLEAR = "clear",
}

export interface SlashItem {
  name: string;
  description: string;
  command: CommandName | null;
}
