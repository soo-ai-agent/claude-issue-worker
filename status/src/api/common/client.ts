import { ApiError } from "@/api/common/api-error";
import { REPOSITORY } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

/** GitHub REST API 의 맨 위 주소입니다. 이 주소로 시작하는 path 는 이 저장소 밖(다른 저장소, /user)을 부릅니다. */
export const GITHUB_API: string = "https://api.github.com";

const REPOSITORY_URL: string = `${GITHUB_API}/repos/${REPOSITORY}`;

// 토큰을 실어 보내므로 GitHub API 밖의 주소는 받지 않는다
function urlOf(path: string): string {
  return path.startsWith(`${GITHUB_API}/`) ? path : `${REPOSITORY_URL}${path}`;
}

async function send(
  method: string,
  path: string,
  body: string | null,
  accept: string = "application/vnd.github+json",
): Promise<Response> {
  const options: RequestInit = {
    method: method,
    headers: {
      Authorization: `Bearer ${loadToken()}`,
      Accept: accept,
      // 밝히지 않으면 브라우저가 text/plain 으로 보내 GitHub 이 415 로 거절할 수 있다
      ...(body === null ? {} : { "Content-Type": "application/json" }),
    },
    cache: "no-store",
    body: body,
  };
  let response: Response;
  try {
    response = await fetch(urlOf(path), options);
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

/**
 * 이 저장소의 GitHub REST API 를 사람이 넣은 토큰으로 부릅니다. path 는 "/issues" 처럼 저장소 아래 경로입니다.
 * 다른 저장소나 /user 는 GITHUB_API 로 시작하는 주소를 path 로 줍니다.
 */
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

  /** POST 해서 JSON 이 아닌 응답(GitHub 이 그린 HTML)을 글로 받습니다. */
  async postText<D>(path: string, data: D, accept: string): Promise<string> {
    const response: Response = await send("POST", path, JSON.stringify(data), accept);
    return response.text();
  },

  /** 응답 본문이 없는 POST 입니다. */
  async trigger<D>(path: string, data: D): Promise<void> {
    await send("POST", path, JSON.stringify(data));
  },

  /** data 를 주지 않으면 본문 없이 보냅니다. */
  async put<D>(path: string, data?: D): Promise<void> {
    await send("PUT", path, data === undefined ? null : JSON.stringify(data));
  },

  /** 파일 지우기처럼 본문을 싣는 DELETE 입니다. */
  async delete<D>(path: string, data: D): Promise<void> {
    await send("DELETE", path, JSON.stringify(data));
  },
};
