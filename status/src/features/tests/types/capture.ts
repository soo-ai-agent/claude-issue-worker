import type { LoadedCapture } from "@/features/tests/types/loaded-capture";

export interface Capture {
  readonly name: string;
  readonly isPending: boolean;
  readonly loaded: LoadedCapture | null;
}
