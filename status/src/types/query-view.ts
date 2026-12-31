export type QueryView<T> = PendingView | ErrorView | ({ readonly status: "success" } & T);

export interface PendingView {
  readonly status: "pending";
}

export interface ErrorView {
  readonly status: "error";
  readonly error: Error;
  readonly retry: () => void;
}
