import { ApiError, NO_RESPONSE_STATUS } from "@/lib/api-error";
import { REPOSITORY } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

export const GITHUB_API: string = "https://api.github.com";

const REPOSITORY_URL: string = `${GITHUB_API}/repos/${REPOSITORY}`;

// 토큰을 실어 보내므로 GitHub API 밖의 주소는 받지 않는다
function getApiUrl(path: string): string {
  return path.startsWith(`${GITHUB_API}/`) ? path : `${REPOSITORY_URL}${path}`;
}

type JsonValue = string | number | boolean | JsonValue[] | { [name: string]: JsonValue };
type JsonData = Record<string, JsonValue>;

interface SendOptions {
  body?: string;
  accept: string;
  cache: RequestCache;
}

const BASIC_OPTIONS: SendOptions = {
  accept: "application/vnd.github+json",
  cache: "no-store",
};

async function readReason(response: Response): Promise<string> {
  try {
    const answer: { message?: string } = await response.json();
    return answer.message ?? "";
  } catch {
    return "";
  }
}

const SECOND_MS: number = 1000;

function makeTime(ms: number): string {
  const time: Date = new Date(ms);
  return Number.isNaN(time.getTime()) ? "" : time.toISOString();
}

function readResetTime(headers: Headers): string {
  // 한도를 다 쓴 응답에서만 x-ratelimit-reset 이 풀리는 시각이다. 초로 온다. 예: 1798606800
  const resetSeconds: string | null = headers.get("x-ratelimit-reset");
  if (headers.get("x-ratelimit-remaining") === "0" && resetSeconds !== null) {
    return makeTime(Number(resetSeconds) * SECOND_MS);
  }
  const waitSeconds: string | null = headers.get("retry-after");
  if (waitSeconds !== null) {
    return makeTime(Date.now() + Number(waitSeconds) * SECOND_MS);
  }
  return "";
}

async function send(method: string, path: string, options: SendOptions): Promise<Response> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${loadToken()}`,
    Accept: options.accept,
  };
  if (options.body !== undefined) {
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
    throw new ApiError(NO_RESPONSE_STATUS, method, path);
  }
  if (!response.ok) {
    const reason: string = await readReason(response);
    const resetAt: string = readResetTime(response.headers);
    throw new ApiError(response.status, method, path, reason, resetAt);
  }
  return response;
}

export const api = {
  async get<T>(path: string): Promise<T> {
    const response: Response = await send("GET", path, BASIC_OPTIONS);
    return response.json();
  },

  // no-cache 는 ETag 로 되묻고, GitHub 은 바뀌지 않은 응답(304)을 요청 한도에 세지 않는다
  async getLive<T>(path: string): Promise<T> {
    const response: Response = await send("GET", path, { ...BASIC_OPTIONS, cache: "no-cache" });
    return response.json();
  },

  async getText(path: string, accept: string): Promise<string> {
    const response: Response = await send("GET", path, { ...BASIC_OPTIONS, accept });
    return response.text();
  },

  async getBlob(path: string, accept: string): Promise<Blob> {
    const response: Response = await send("GET", path, { ...BASIC_OPTIONS, accept });
    return response.blob();
  },

  async post<T>(path: string, data: JsonData): Promise<T> {
    const response: Response = await send("POST", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
    return response.json();
  },

  async patch<T>(path: string, data: JsonData): Promise<T> {
    const response: Response = await send("PATCH", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
    return response.json();
  },

  async postOnly(path: string, data: JsonData): Promise<void> {
    await send("POST", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
  },

  async put(path: string, data?: JsonData): Promise<void> {
    await send("PUT", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
  },

  async delete(path: string, data: JsonData): Promise<void> {
    await send("DELETE", path, { ...BASIC_OPTIONS, body: JSON.stringify(data) });
  },
};
