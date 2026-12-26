import { useEffect, useState } from "react";

export function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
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
