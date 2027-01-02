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

export type SlashItem = CommandItem | { kind: "skill"; name: string; description: string };

export interface CommandItem {
  kind: "command";
  name: CommandName;
  description: string;
}

export interface EditedText {
  text: string;
  cursor: number;
}

export interface Command {
  name: CommandName;
  value: string;
}
