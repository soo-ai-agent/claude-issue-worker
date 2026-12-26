import { type JSX, type RefObject, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import styles from "@/features/logs/components/logs.module.css";

interface LogDownloadButtonProps {
  // 내려받을 파일 이름
  readonly name: string;
  readonly text: string;
  // 참이면 도구 줄 오른쪽 끝에 붙는 작은 버튼 모양이에요
  readonly isTool?: boolean;
}

/** 로그 원문을 파일로 내려받는 버튼입니다. */
export function LogDownloadButton({ name, text, isTool = false }: LogDownloadButtonProps): JSX.Element {
  // 내려받는 동안만 값이 있는 blob 주소
  const [url, setUrl] = useState<string | null>(null);
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement | null>(null);

  function download(): void {
    const blobUrl: string = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    // 브라우저는 download 속성이 있는 링크를 눌러야 파일로 받아요(React 밖의 것과 맞추기).
    // 링크는 React 가 그리고, 그려진 뒤에 눌러야 해서 flushSync 로 바로 그린 다음 ref 로 눌러요
    flushSync((): void => setUrl(blobUrl));
    linkRef.current?.click();
    // 바로 풀면 일부 브라우저가 받기를 취소한다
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
