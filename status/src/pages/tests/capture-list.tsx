// 캡처를 받아 웹 화면, 모바일 화면, 그림이 아닌 파일로 나눠 늘어놓는다
import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import styles from "@/features/tests/components/tests.module.css";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import {
  CaptureKind,
  findCaptureStep,
  findCaptureTitle,
  getCaptureKind,
  getFrameRatio,
  isCutInFrame,
} from "@/features/tests/utils/tests";
import { readTestSteps, type TestStep } from "@/features/tests/utils/test-report";
import { testFileOptions } from "@/lib/github/tests";
import { CaptureViewer, type ViewerImage } from "@/pages/tests/capture-viewer";
import { captureOptions, type ImageSize } from "@/pages/tests/read-capture";
import type { TestResult } from "@/types/shared";

// 캡처 한 장. steps 는 테스터가 보고에 적은, 이 화면을 찍은 테스트가 하는 일이다
interface Shot extends ViewerImage {
  kind: CaptureKind;
  steps: string | null;
}

interface OtherFile {
  name: string;
  // 읽지 못했으면 없다
  blob: Blob | undefined;
}

export function CaptureList({ pr, result }: { pr: number; result: TestResult }) {
  // 크게 보고 있는 캡처의 이름
  const [openName, setOpenName] = useState<string>();
  const reportQuery = useQuery(testFileOptions(pr, result.at, "report.md"));
  const captureQueries = useQueries({
    queries: result.captures.map((name) => captureOptions(pr, result.at, name)),
  });

  const testSteps = readTestSteps(reportQuery.data ?? "");
  const shots: Shot[] = [];
  const otherFiles: OtherFile[] = [];
  result.captures.forEach((name, index) => {
    const { isPending, data: capture } = captureQueries[index];
    if (isPending) {
      return;
    }
    if (capture !== undefined && capture.size !== null) {
      shots.push(makeShot(name, capture.blob, capture.size, testSteps));
    } else {
      otherFiles.push({ name, blob: capture?.blob });
    }
  });
  const webShots = shots.filter((shot) => shot.kind === CaptureKind.WEB);
  const mobileShots = shots.filter((shot) => shot.kind === CaptureKind.MOBILE);

  // 크게 볼 때는 화면에 놓인 차례대로 넘긴다
  const allShots = [...webShots, ...mobileShots];
  const openIndex = allShots.findIndex((shot) => shot.name === openName);

  return (
    <>
      {captureQueries.some((query) => query.isPending) && <QueryLoading />}
      <ShotGroup title="웹 화면" kind={CaptureKind.WEB} shots={webShots} onOpen={setOpenName} />
      <ShotGroup
        title="모바일 화면"
        kind={CaptureKind.MOBILE}
        shots={mobileShots}
        onOpen={setOpenName}
      />
      {otherFiles.length > 0 && (
        <Section title={`그리지 못한 파일 ${otherFiles.length}개`} card={false}>
          <ul className={styles.captureFiles}>
            {otherFiles.map(({ name, blob }) => (
              <li key={name}>
                <span className="data">{name}</span>
                {blob === undefined ? (
                  <span className={styles.warn}>읽지 못했어요.</span>
                ) : (
                  <FileLink name={name} blob={blob} />
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {openIndex !== -1 && (
        <CaptureViewer
          images={allShots}
          index={openIndex}
          onMove={(index) => setOpenName(allShots[index].name)}
          onClose={() => setOpenName(undefined)}
        />
      )}
    </>
  );
}

function makeShot(name: string, blob: Blob, size: ImageSize, testSteps: TestStep[]): Shot {
  const { width, height } = size;
  const step = findCaptureStep(name, testSteps);
  return {
    name,
    title: step?.name ?? findCaptureTitle(name) ?? name,
    kind: getCaptureKind(width, height),
    steps: step === null ? null : step.steps,
    blob,
    width,
    height,
  };
}

interface ShotGroupProps {
  title: string;
  kind: CaptureKind;
  shots: Shot[];
  onOpen: (name: string) => void;
}

function ShotGroup({ title, kind, shots, onOpen }: ShotGroupProps) {
  if (shots.length === 0) {
    return null;
  }
  return (
    <Section title={`${title} ${shots.length}장`} card={false}>
      <div className={styles.captures} data-kind={kind}>
        {shots.map((shot) => (
          <ShotCard key={shot.name} shot={shot} onOpen={onOpen} />
        ))}
      </div>
    </Section>
  );
}

function ShotCard({ shot, onOpen }: { shot: Shot; onOpen: (name: string) => void }) {
  const url = useObjectUrl(shot.blob);
  // 어떤 화면인지 알아내지 못하면 파일 이름이 제목이다
  const hasTitle = shot.title !== shot.name;
  return (
    <figure className={styles.capture}>
      <Button
        className={styles.shot}
        style={{ aspectRatio: getFrameRatio(shot.width, shot.height) }}
        aria-label={`${shot.title} 화면 캡처 크게 보기`}
        onClick={() => onOpen(shot.name)}
      >
        {url !== null && <img src={url} alt="" style={{ maxWidth: shot.width }} />}
        {isCutInFrame(shot.width, shot.height) && (
          <span className={styles.cut}>아래로 더 있어요</span>
        )}
      </Button>
      <figcaption>
        {hasTitle && <span className={styles.captureTitle}>{shot.title}</span>}
        {shot.steps !== null && (
          <span className={styles.captureSteps}>
            <span className={styles.captureLabel}>하는 일</span> {shot.steps}
          </span>
        )}
        {!hasTitle && <span>{shot.name}</span>}
      </figcaption>
    </figure>
  );
}

function FileLink({ name, blob }: { name: string; blob: Blob }) {
  const url = useObjectUrl(blob);
  if (url === null) {
    return null;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      새 탭에서 열기<span className="sr-only"> — {name}</span>
    </a>
  );
}
