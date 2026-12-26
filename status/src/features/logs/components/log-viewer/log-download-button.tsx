import { type JSX, type RefObject, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import styles from "@/features/logs/components/logs.module.css";

interface LogDownloadButtonProps {
  readonly name: string;
  readonly text: string;
  readonly isTool?: boolean;
}

export function LogDownloadButton({ name, text, isTool = false }: LogDownloadButtonProps): JSX.Element {
  const [url, setUrl] = useState<string | null>(null);
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement | null>(null);

  function download(): void {
    const blobUrl: string = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    flushSync((): void => setUrl(blobUrl));
    linkRef.current?.click();
    // 주소를 바로 없애면 일부 브라우저가 내려받기를 취소한다
    setTimeout((): void => {
      URL.revokeObjectURL(blobUrl);
      setUrl(null);
    }, 0);
  }

  return (
    <>
      <Button className={isTool ? styles.foldAll : undefined} onClick={download}>다운로드</Button>
      {url === null ? <></> : <a ref={linkRef} href={url} download={name} hidden />}
    </>
  );
}
