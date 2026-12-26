import { ApiError } from "@/lib/api-error";
import { REPOSITORY } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

export const GITHUB_API: string = "https://api.github.com";

const REPOSITORY_URL: string = `${GITHUB_API}/repos/${REPOSITORY}`;

// 토큰을 실어 보내므로 GitHub API 밖의 주소는 받지 않는다
function getApiUrl(path: string): string {
  return path.startsWith(`${GITHUB_API}/`) ? path : `${REPOSITORY_URL}${path}`;
}

async function send(method: string, path: string, body: string | null, accept: string = "application/vnd.github+json", cache: RequestCache = "no-store"): Promise<Response> {
  const options: RequestInit = {
    method: method,
    headers: {
      Authorization: `Bearer ${loadToken()}`,
      Accept: accept,
      ...(body === null ? {} : { "Content-Type": "application/json" }),
    },
    cache: cache,
    body: body,
  };
  let response: Response;
  try {
    response = await fetch(getApiUrl(path), options);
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

export const api = {
  // live 는 ETag 로 되묻는데, GitHub 은 바뀌지 않은 응답(304)을 요청 한도에 세지 않는다
  async get<T>(path: string, live: boolean = false): Promise<T> {
    const response: Response = await send("GET", path, null, undefined, live ? "no-cache" : "no-store");
    return response.json();
  },

  async getText(path: string, accept: string): Promise<string> {
    const response: Response = await send("GET", path, null, accept);
    return response.text();
  },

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

  async trigger<D>(path: string, data: D): Promise<void> {
    await send("POST", path, JSON.stringify(data));
  },

  async put<D>(path: string, data?: D): Promise<void> {
    await send("PUT", path, data === undefined ? null : JSON.stringify(data));
  },

  async delete<D>(path: string, data: D): Promise<void> {
    await send("DELETE", path, JSON.stringify(data));
  },
};
