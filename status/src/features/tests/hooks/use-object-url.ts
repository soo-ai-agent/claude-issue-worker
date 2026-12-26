import { useEffect, useState } from "react";

/** 받은 파일(Blob)을 img 나 링크에 쓸 주소로 바꿉니다. 쓰지 않게 되면 주소를 풀어요. 아직 없으면 null. */
export function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  // 브라우저가 Blob 에 내주는 주소는 React 밖의 것이라 effect 로 만들고, 정리 함수에서 풀어 준다
  useEffect((): (() => void) | undefined => {
    if (blob === null) {
      return undefined;
    }
    const objectUrl: string = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return (): void => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return url;
}
