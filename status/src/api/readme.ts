import { api } from "@/api/common/client";
import type { Readme } from "@/types/github";
import { decodeBase64Text } from "@/utils/base64";

export const readmeQueryKeys = {
  readme: ["readme"] as const,
};

/** 저장소 README 의 글을 읽습니다. GitHub 이 base64 로 보내므로 여기서 한 번 풉니다. */
export async function fetchReadmeText(): Promise<string> {
  const readme: Readme = await api.get<Readme>("/readme");
  return decodeBase64Text(readme.content);
}
