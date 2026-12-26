/** 조회 하나를 읽은 상태입니다. 한 번도 받지 못하고 실패했을 때만 error 이고, 다시 받기만 실패하면 마지막 값의 success 예요. */
export type Loaded<T> =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly data: T };
