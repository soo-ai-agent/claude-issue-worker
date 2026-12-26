import { redirect } from "react-router-dom";

import { TOKEN_PATH } from "@/config/paths";
import { api } from "@/lib/api-client";
import { loadToken, removeToken, saveToken } from "@/lib/token";
import type { Repository } from "@/types/github/repository";

export async function saveTokenIfValid(token: string): Promise<void> {
  const previousToken: string = loadToken();
  saveToken(token);
  try {
    await api.get<Repository>("");
  } catch (error) {
    if (previousToken === "") {
      removeToken();
    } else {
      saveToken(previousToken);
    }
    throw error;
  }
}

export function requireAuth(): Response | null {
  if (loadToken() === "") {
    return redirect(TOKEN_PATH);
  }
  return null;
}
