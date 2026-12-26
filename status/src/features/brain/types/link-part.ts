import type { LinkPartKind } from "@/features/brain/types/link-part-kind";

export type LinkPart =
  | { readonly kind: LinkPartKind.TEXT; readonly text: string }
  | { readonly kind: LinkPartKind.LINK; readonly target: string; readonly label: string };
