import { useEffect, useState } from "react";

// 받아 둔 파일을 <img> 나 링크로 열 수 있는 주소로 바꾼다. 다 쓴 주소는 돌려준다
export function useObjectUrl(blob: Blob): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const newUrl = URL.createObjectURL(blob);
    setUrl(newUrl);
    return () => URL.revokeObjectURL(newUrl);
  }, [blob]);
  return url;
}
