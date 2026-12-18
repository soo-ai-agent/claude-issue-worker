import { ApiError } from "@/api/common/api-error";
import { REPOSITORY } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

const REPOSITORY_URL: string = `https://api.github.com/repos/${REPOSITORY}`;

async function send(method: string, path: string, body: string | null): Promise<Response> {
  const options: RequestInit = {
    method: method,
    headers: { Authorization: `Bearer ${loadToken()}`, Accept: "application/vnd.github+json" },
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
    throw new ApiError(response.status, method, path);
  }
  return response;
}

/** 이 저장소의 GitHub REST API 를 사람이 넣은 토큰으로 부릅니다. path 는 "/issues" 처럼 저장소 아래 경로입니다. */
export const api = {
  async get<T>(path: string): Promise<T> {
    const response: Response = await send("GET", path, null);
    return response.json();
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

  async put(path: string): Promise<void> {
    await send("PUT", path, null);
  },
};
