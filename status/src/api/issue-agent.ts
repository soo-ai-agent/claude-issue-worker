import Anthropic from "@anthropic-ai/sdk";

import { InputError } from "@/api/common/api-error";
import { fetchTextFile } from "@/api/contents";
import { fetchReadmeText } from "@/api/readme";
import { REPOSITORY } from "@/config/dashboard";
import { ISSUE_AGENT_SYSTEM } from "@/features/dashboard/utils/issue-draft";

export interface ChatTurn {
  readonly role: "user" | "assistant";
  readonly text: string;
}

export const issueAgentQueryKeys = {
  context: ["issue-agent-context"] as const,
};

/** 에이전트에게 붙여 줄 저장소 글(README, CLAUDE.md)입니다. 없는 파일은 뺍니다. */
export async function fetchIssueAgentContext(): Promise<string> {
  const [readme, claude] = await Promise.all([
    fetchReadmeText().catch((): string => ""),
    fetchTextFile("CLAUDE.md", null),
  ]);
  // ponytail: README 와 CLAUDE.md 만 준다. 파일 구조까지 필요해지면 git trees 를 붙인다
  return [`# 저장소 ${REPOSITORY}`, readme === "" ? "" : `## README\n${readme}`, claude === null ? "" : `## CLAUDE.md\n${claude.text}`]
    .filter((part: string): boolean => part !== "")
    .join("\n\n");
}

/**
 * 대화를 보내고 에이전트의 답 글을 받습니다.
 * 키는 이 브라우저에서 api.anthropic.com 으로만 갑니다.
 */
export async function askIssueAgent(key: string, context: string, turns: readonly ChatTurn[]): Promise<string> {
  // 사람이 자기 키를 자기 브라우저에 넣는 화면이라 브라우저 호출을 허용한다
  const client: Anthropic = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  const message = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: `${ISSUE_AGENT_SYSTEM}\n\n${context}`, cache_control: { type: "ephemeral" } }],
    messages: turns.map((turn: ChatTurn) => ({ role: turn.role, content: turn.text })),
  }).catch((error: unknown): never => {
    throw new InputError(anthropicErrorMessage(error));
  });
  if (message.stop_reason === "refusal") {
    throw new Error("에이전트가 이 요청에 답하지 않았어요. 표현을 바꿔 다시 보내 주세요.");
  }
  return message.content.map((block) => (block.type === "text" ? block.text : "")).join("");
}

/** Anthropic 오류를 사람이 할 일이 보이는 문장으로 바꿉니다. 원래 메시지도 붙여 둡니다. */
export function anthropicErrorMessage(error: unknown): string {
  if (error instanceof Anthropic.APIConnectionError) {
    return "api.anthropic.com 에 닿지 못했어요. 네트워크나 광고 차단 확장을 확인해 주세요.";
  }
  if (!(error instanceof Anthropic.APIError)) {
    return `에이전트를 부르지 못했어요: ${String(error)}`;
  }
  const detail: string = error.message;
  // 조직 설정이 브라우저 호출을 막으면 키가 맞아도 401 이 온다
  if (detail.includes("CORS")) {
    return `이 키의 조직이 브라우저에서 부르는 것을 막아 두었어요. 브라우저 호출을 허용한 조직의 키를 쓰거나, 조직 관리자에게 물어봐 주세요. (${detail})`;
  }
  if (error.status === 401) {
    return `API 키가 맞지 않아요. 토큰과 키 화면에서 키를 다시 넣어 주세요. (${detail})`;
  }
  if (error.status === 403) {
    return `이 키로는 이 모델을 쓸 수 없어요. (${detail})`;
  }
  if (error.status === 429) {
    return `요청 한도에 걸렸어요. 잠시 뒤 다시 보내 주세요. (${detail})`;
  }
  return `Anthropic 이 요청을 거절했어요 (${error.status}). ${detail}`;
}
