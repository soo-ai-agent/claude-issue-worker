import { ApiError } from "@/lib/api-error";

export function isOldWorkflowError(error: Error): boolean {
  return (
    error instanceof ApiError && error.status === 422 && error.reason.includes("Unexpected inputs")
  );
}
