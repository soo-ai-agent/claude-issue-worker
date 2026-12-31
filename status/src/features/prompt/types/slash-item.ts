import type { CommandName } from "@/features/prompt/types/command-name";

export interface SlashItem {
  name: string;
  description: string;
  command: CommandName | null;
}
