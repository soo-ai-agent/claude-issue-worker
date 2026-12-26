import { ApiError } from "@/lib/api-error";
import { REPOSITORY } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

export const GITHUB_API: string = "https://api.github.com";

const REPOSITORY_URL: string = `${GITHUB_API}/repos/${REPOSITORY}`;

// 토큰을 실어 보내므로 GitHub API 밖의 주소는 받지 않는다
function getApiUrl(path: string): string {
  return path.startsWith(`${GITHUB_API}/`) ? path : `${REPOSITORY_URL}${path}`;
}

interface SendOptions {
  readonly body: string | null;
  readonly accept: string;
  readonly cache: RequestCache;
}

const BASIC_OPTIONS: SendOptions = { body: null, accept: "application/vnd.github+json", cache: "no-store" };

function readReason(response: Response): Promise<string> {
  return response.json().then((body: { message?: string }): string => body.message ?? "", (): string => "");
}

async function send(method: string, path: string, options: SendOptions): Promise<Response> {
  const request: RequestInit = {
    method: method,
    headers: {
      Authorization: `Bearer ${loadToken()}`,
      Accept: options.accept,
      ...(options.body === null ? {} : { "Content-Type": "application/json" }),
    },
    cache: options.cache,
    body: options.body,
  };
  let response: Response;
  try {
    response = await fetch(getApiUrl(path), request);
  } catch {
    throw new ApiError(0, method, path);
  }
  if (!response.ok) {
    throw new ApiError(response.status, method, path, await readReason(response));
  }
  return response;
}

export const api = {
  async get<T>(path: string): Promise<T> {
    const response: Response = await send("GET", path, BASIC_OPTIONS);
    return response.json();
  },

  // ETag 로 되묻는데, GitHub 은 바뀌지 않은 응답(304)을 요청 한도에 세지 않는다
  async getLive<T>(path: string): Promise<T> {
    const response: Response = await send("GET", path, { ...BASIC_OPTIONS, cache: "no-cache" });
    return response.json();
  },

  async getText(path: string, accept: string): Promise<string> {
    const response: Response = await send("GET", path, { ...BASIC_OPTIONS, accept: accept });
    return response.text();
  },

  async getBlob(path: string, accept: string): Promise<Blob> {
    const response: Response = await send("GET", path, { ...BASIC_OPTIONS, accept: accept });
    return response.blob();
  },

  async post<T, D>(path: string, data: D): Promise<T> {
    const response: Response = await send("POST", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
    return response.json();
  },

  async patch<T, D>(path: string, data: D): Promise<T> {
    const response: Response = await send("PATCH", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
    return response.json();
  },

  async trigger<D>(path: string, data: D): Promise<void> {
    await send("POST", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
  },

  async put<D>(path: string, data?: D): Promise<void> {
    await send("PUT", path, { ...BASIC_OPTIONS, body: data === undefined ? null : JSON.stringify(data) });
  },

  async delete<D>(path: string, data: D): Promise<void> {
    await send("DELETE", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
  },
};
