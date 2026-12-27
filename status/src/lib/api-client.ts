// GitHub API 에 요청을 보내는 하나뿐인 창구. 실패하면 ApiError 를 던진다
import { ApiError } from "@/lib/api-error";
import { REPOSITORY } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

export const GITHUB_API = "https://api.github.com";

const REPOSITORY_URL = `${GITHUB_API}/repos/${REPOSITORY}`;

// 토큰을 실어 보내므로 GitHub API 밖의 주소는 받지 않는다
function getApiUrl(path: string): string {
  return path.startsWith(`${GITHUB_API}/`) ? path : `${REPOSITORY_URL}${path}`;
}

interface SendOptions {
  body: string | null;
  accept: string;
  cache: RequestCache;
}

const BASIC_OPTIONS: SendOptions = {
  body: null,
  accept: "application/vnd.github+json",
  cache: "no-store",
};

// GitHub 이 거절한 까닭. 응답이 JSON 이 아니면 까닭을 모른다
async function readReason(response: Response): Promise<string> {
  let body;
  try {
    body = await response.json();
  } catch {
    return "";
  }
  return body.message ?? "";
}

async function send(method: string, path: string, options: SendOptions): Promise<Response> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${loadToken()}`,
    Accept: options.accept,
  };
  if (options.body !== null) {
    headers["Content-Type"] = "application/json";
  }
  let response: Response;
  try {
    response = await fetch(getApiUrl(path), {
      method,
      headers,
      cache: options.cache,
      body: options.body,
    });
  } catch {
    // 네트워크가 끊기면 응답이 없으므로 상태를 0 으로 적는다
    throw new ApiError(0, method, path);
  }
  if (!response.ok) {
    throw new ApiError(response.status, method, path, await readReason(response));
  }
  return response;
}

export const api = {
  async get<T>(path: string): Promise<T> {
    const response = await send("GET", path, BASIC_OPTIONS);
    return response.json();
  },

  // ETag 로 되묻는데, GitHub 은 바뀌지 않은 응답(304)을 요청 한도에 세지 않는다
  async getLive<T>(path: string): Promise<T> {
    const response = await send("GET", path, { ...BASIC_OPTIONS, cache: "no-cache" });
    return response.json();
  },

  async getText(path: string, accept: string): Promise<string> {
    const response = await send("GET", path, { ...BASIC_OPTIONS, accept });
    return response.text();
  },

  async getBlob(path: string, accept: string): Promise<Blob> {
    const response = await send("GET", path, { ...BASIC_OPTIONS, accept });
    return response.blob();
  },

  async post<T>(path: string, data: unknown): Promise<T> {
    const response = await send("POST", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
    return response.json();
  },

  async patch<T>(path: string, data: unknown): Promise<T> {
    const response = await send("PATCH", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
    return response.json();
  },

  async trigger(path: string, data: unknown) {
    await send("POST", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
  },

  async put(path: string, data?: unknown) {
    await send("PUT", path, {
      ...BASIC_OPTIONS,
      body: data === undefined ? null : JSON.stringify(data),
    });
  },

  async delete(path: string, data: unknown) {
    await send("DELETE", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
  },
};
