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

const SECOND_MS = 1000;

// 1970년부터 센 밀리초를 GitHub 이 주는 시각과 같은 글로 바꾼다. 수가 아니면 null. 예: 2026-12-30T05:00:00.000Z
function makeTime(ms: number): string | null {
  const time = new Date(ms);
  return Number.isNaN(time.getTime()) ? null : time.toISOString();
}

// 요청 한도가 풀리는 시각. 한도에 닿은 응답이 아니거나 GitHub 이 알려 주지 않았으면 null
function readResetTime(headers: Headers): string | null {
  // 한 시간 한도를 다 썼을 때만 x-ratelimit-reset 이 풀리는 시각이다. 1970년부터 센 초로 온다. 예: 1798606800
  const resetSeconds = headers.get("x-ratelimit-reset");
  if (headers.get("x-ratelimit-remaining") === "0" && resetSeconds !== null) {
    return makeTime(Number(resetSeconds) * SECOND_MS);
  }
  // 짧은 동안 너무 많이 보내 막혔으면 기다릴 초를 알려 준다. 예: 60
  const waitSeconds = headers.get("retry-after");
  if (waitSeconds !== null) {
    return makeTime(Date.now() + Number(waitSeconds) * SECOND_MS);
  }
  return null;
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
    const reason = await readReason(response);
    const resetAt = readResetTime(response.headers);
    throw new ApiError(response.status, method, path, reason, resetAt);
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
