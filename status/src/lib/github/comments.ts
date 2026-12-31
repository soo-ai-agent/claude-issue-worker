import { api } from "@/lib/api-client";
import type { Comment } from "@/types/github/comment";

// GitHub 은 오래된 것부터 주므로 첫 쪽만 읽으면 가장 새 것이 빠진다
export async function getAllPages<Item>(path: string): Promise<Item[]> {
  const items: Item[] = [];
  let page: number = 1;
  while (true) {
    const part: Item[] = await api.get<Item[]>(`${path}?per_page=100&page=${page}`);
    items.push(...part);
    if (part.length < 100) {
      return items;
    }
    page += 1;
  }
}

export function getComments(number: number): Promise<Comment[]> {
  return getAllPages<Comment>(`/issues/${number}/comments`);
}
