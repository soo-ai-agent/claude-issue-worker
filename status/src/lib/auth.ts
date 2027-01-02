import { redirect } from "react-router";

import { getRepository } from "@/lib/github/repository";
import { loadToken, removeToken, saveToken } from "@/lib/token";

export async function saveTokenIfValid(token: string): Promise<void> {
  const previousToken: string = loadToken();
  saveToken(token);
  try {
    await getRepository();
  } catch (error) {
    if (previousToken === "") {
      removeToken();
    } else {
      saveToken(previousToken);
    }
    throw error;
  }
}

export function checkToken(): Response | null {
  if (loadToken() === "") {
    return redirect("/token");
  }
  return null;
}
