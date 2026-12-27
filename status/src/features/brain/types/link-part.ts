import type { LinkPartKind } from "@/features/brain/types/link-part-kind";

export type LinkPart =
  | { kind: LinkPartKind.TEXT; text: string }
  | { kind: LinkPartKind.LINK; target: string; label: string };
