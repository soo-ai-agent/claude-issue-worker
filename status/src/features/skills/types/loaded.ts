export type Loaded<T> =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; data: T };
