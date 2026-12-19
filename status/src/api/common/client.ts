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
  cache: RequestCache = "no-store",
): Promise<Response> {
  const options: RequestInit = {
    method: method,
    headers: {
      Authorization: `Bearer ${loadToken()}`,
      Accept: accept,
      // 밝히지 않으면 브라우저가 text/plain 으로 보내 GitHub 이 415 로 거절할 수 있다
      ...(body === null ? {} : { "Content-Type": "application/json" }),
    },
    cache: cache,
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
  /**
   * live 를 켜면 브라우저가 ETag 로 되묻습니다. 바뀌지 않았으면 GitHub 이 304 를 주고 그건 시간당 사용량에 세지 않아요.
   * 대신 응답이 브라우저 캐시에 남으므로, 역할이 도는 동안 몇 초마다 읽는 것에만 씁니다.
   */
  async get<T>(path: string, live: boolean = false): Promise<T> {
    const response: Response = await send("GET", path, null, undefined, live ? "no-cache" : "no-store");
    return response.json();
  },

  /** JSON 이 아닌 응답(파일 원문, GitHub 이 그린 HTML)을 글로 받습니다. */
  async getText(path: string, accept: string): Promise<string> {
    const response: Response = await send("GET", path, null, accept);
    return response.text();
  },

  /** 그림처럼 글이 아닌 파일을 받습니다. accept 로 원문(raw)을 달라고 해요. */
  async getBlob(path: string, accept: string): Promise<Blob> {
    const response: Response = await send("GET", path, null, accept);
    return response.blob();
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

  /** 파일 지우기처럼 본문을 싣는 DELETE 입니다. */
  async delete<D>(path: string, data: D): Promise<void> {
    await send("DELETE", path, JSON.stringify(data));
  },
};
