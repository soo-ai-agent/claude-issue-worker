import { GITHUB_API, api } from "@/api/common/client";
import { REPOSITORY } from "@/config/dashboard";

/**
 * 마크다운 글을 GitHub 이 그린 HTML 로 받습니다. github.com 의 이슈 화면과 같은 규칙이며,
 * GitHub 이 스크립트와 이벤트 속성을 걸러 냅니다. #12 같은 참조는 이 저장소로 이어집니다.
 */
export function renderMarkdown(text: string): Promise<string> {
  return api.postText(`${GITHUB_API}/markdown`, { text: text, mode: "gfm", context: REPOSITORY }, "text/html");
}

export const markdownQueryKeys = {
  html: (text: string) => ["markdown", text] as const,
};
