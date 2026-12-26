import type { Label } from "@/types/github/label";
import type { Milestone } from "@/types/github/milestone";

export interface Issue {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly html_url: string;
  readonly body: string | null;
  readonly labels: readonly Label[];
  readonly milestone?: Milestone | null;
}
