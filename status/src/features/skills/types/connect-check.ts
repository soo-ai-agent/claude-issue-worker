export type ConnectCheck =
  | { readonly kind: "none" }
  | { readonly kind: "checking" }
  | { readonly kind: "unreadable" }
  | { readonly kind: "empty" }
  | { readonly kind: "searching" }
  | { readonly kind: "noSkills" }
  | { readonly kind: "found"; readonly skillCount: number; readonly groupCount: number };
