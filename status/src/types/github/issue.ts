import type { Label } from "@/types/github/label";
import type { Milestone } from "@/types/github/milestone";

export interface Issue {
  number: number;
  title: string;
  state: string;
  created_at: string;
  updated_at: string;
  html_url: string;
  body: string | null;
  labels: Label[];
  milestone?: Milestone | null;
}
