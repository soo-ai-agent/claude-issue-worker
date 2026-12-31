import { useEffect, useState } from "react";

export function useObjectUrl(blob: Blob): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect((): (() => void) => {
    const newUrl: string = URL.createObjectURL(blob);
    setUrl(newUrl);
    return (): void => URL.revokeObjectURL(newUrl);
  }, [blob]);
  return url;
}
