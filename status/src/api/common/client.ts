import { ApiError } from "@/api/common/api-error";
import { REPOSITORY } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

const REPOSITORY_URL: string = `https://api.github.com/repos/${REPOSITORY}`;

async function send(
  method: string,
  path: string,
  body: string | null,
  accept: string = "application/vnd.github+json",
): Promise<Response> {
  const options: RequestInit = {
    method: method,
    headers: { Authorization: `Bearer ${loadToken()}`, Accept: accept },
    cache: "no-store",
    body: body,
  };
  let response: Response;
  try {
    response = await fetch(`${REPOSITORY_URL}${path}`, options);
  } catch {
    throw new ApiError(0, method, path);
  }
  if (!response.ok) {
    const reason: string = await response.json().then(
      (body: { message?: string }) => body.message ?? "",
      () => "",
    );
    throw new ApiError(response.status, method, path, reason);
  }
  return response;
}

/** 이 저장소의 GitHub REST API 를 사람이 넣은 토큰으로 부릅니다. path 는 "/issues" 처럼 저장소 아래 경로입니다. */
export const api = {
  async get<T>(path: string): Promise<T> {
    const response: Response = await send("GET", path, null);
    return response.json();
  },

  /** JSON 이 아닌 응답(파일 원문, GitHub 이 그린 HTML)을 글로 받습니다. */
  async getText(path: string, accept: string): Promise<string> {
    const response: Response = await send("GET", path, null, accept);
    return response.text();
  },

  async post<T, D>(path: string, data: D): Promise<T> {
    const response: Response = await send("POST", path, JSON.stringify(data));
    return response.json();
  },

  async patch<T, D>(path: string, data: D): Promise<T> {
    const response: Response = await send("PATCH", path, JSON.stringify(data));
    return response.json();
  },

  /** 응답 본문이 없는 POST 입니다. */
  async trigger<D>(path: string, data: D): Promise<void> {
    await send("POST", path, JSON.stringify(data));
  },

  /** data 를 주지 않으면 본문 없이 보냅니다. */
  async put<D>(path: string, data?: D): Promise<void> {
    await send("PUT", path, data === undefined ? null : JSON.stringify(data));
  },
};
