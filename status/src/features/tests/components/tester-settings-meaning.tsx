import type { JSX } from "react";

import { type CommandStep, type PathMeaning, readCommandSteps, readPathMeanings } from "@/features/tests/utils/setting-meaning";
import styles from "./tester-settings-meaning.module.css";

export function TesterSettingsMeaning({ values }: { readonly values: Readonly<Record<string, string | undefined>> }): JSX.Element {
  const command: string = values.CLAUDE_TEST_COMMAND ?? "";
  const paths: string = values.CLAUDE_TEST_PATHS ?? "";
  const captures: string = values.CLAUDE_TEST_CAPTURE_DIR ?? "";
  return (
    <dl className={styles.meaning}>
      <div>
        <dt>어떻게 확인하나요 <span className={styles.name}>검사 명령</span></dt>
        <dd>
          {command === ""
            ? <span className={styles.warn}>정해지지 않았어요. 테스터가 일하지 않고 멈춰요.</span>
            : (
              <>
                <p>아래 순서로 돌려요. 모두 오류 없이 끝나야 통과예요.</p>
                <ol>
                  {readCommandSteps(command).map((step: CommandStep, index: number): JSX.Element => (
                    <li key={`${index}-${step.part}`}>
                      {step.meaning ?? "직접 적은 명령을 돌려요"} <code className="data">{step.part}</code>
                    </li>
                  ))}
                </ol>
              </>
            )}
        </dd>
      </div>
      <div>
        <dt>테스터가 고칠 수 있는 곳 <span className={styles.name}>테스트 경로</span></dt>
        <dd>
          {paths === ""
            ? <span className={styles.warn}>정해지지 않았어요. 테스터가 일하지 않고 멈춰요.</span>
            : (
              <ul>
                {readPathMeanings(paths).map(({ pattern, meaning }: PathMeaning): JSX.Element => (
                  <li key={pattern}>{meaning} <code className="data">{pattern}</code></li>
                ))}
              </ul>
            )}
        </dd>
      </div>
      <div>
        <dt>화면 사진 <span className={styles.name}>캡처 폴더</span></dt>
        <dd>
          {captures === ""
            ? <span className={styles.muted}>모으지 않아요. 화면 테스트를 쓸 때만 정해요.</span>
            : <p>테스트가 <code className="data">{captures}</code> 폴더에 남긴 화면 사진을 모아 「캡처」 탭에서 보여 줘요.</p>}
        </dd>
      </div>
    </dl>
  );
}
