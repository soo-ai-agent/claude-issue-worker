import type { LoadedCapture } from "@/features/tests/types/loaded-capture";

export interface Capture {
  name: string;
  isPending: boolean;
  loaded: LoadedCapture | null;
}
