import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import styles from "@/features/logs/components/logs.module.css";

interface LogDownloadButtonProps {
  name: string;
  text: string;
  // 찾기 도구 줄의 오른쪽 끝에 놓는 단추면 true
  isTool?: boolean;
}

export function LogDownloadButton({ name, text, isTool = false }: LogDownloadButtonProps) {
  const [url, setUrl] = useState<string | null>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);

  // 글을 파일로 만들어 숨은 링크에 걸고 그 링크를 눌러 내려받는다
  function download() {
    const blobUrl = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    flushSync(() => setUrl(blobUrl));
    linkRef.current?.click();
    // 주소를 바로 없애면 일부 브라우저가 내려받기를 취소한다
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
      setUrl(null);
    }, 0);
  }

  return (
    <>
      <Button className={isTool ? styles.foldAll : undefined} onClick={download}>
        다운로드
      </Button>
      {url !== null && <a ref={linkRef} href={url} download={name} hidden />}
    </>
  );
}
