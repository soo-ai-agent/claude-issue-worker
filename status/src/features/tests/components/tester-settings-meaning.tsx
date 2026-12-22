import type { JSX } from "react";

import { type CommandStep, commandStepsOf, pathMeaningsOf } from "@/features/tests/utils/setting-meaning";
import styles from "@styles/features/tests/components/tester-settings-meaning.module.css";

/**
 * 지금 테스터 설정이 무엇을 하는지 쉬운 말로 풀어 보여 줍니다. 값 자체는 옆에 작게 둬요.
 *
 * @param values - 설정 파일에서 읽은 값. 없는 칸은 빈 값이에요.
 */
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
                <p>일꾼이 일을 마치면 아래 순서로 확인해요. 모두 오류 없이 끝나야 통과예요.</p>
                <ol>
                  {commandStepsOf(command).map((step: CommandStep, index: number) => (
                    // 같은 토막이 두 번 올 수 있어 순서를 키에 넣는다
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
              <>
                <p>테스터는 아래 파일만 새로 쓰거나 고칠 수 있어요. 그 밖의 코드는 건드리지 못해요.</p>
                <ul>
                  {pathMeaningsOf(paths).map(({ pattern, meaning }) => (
                    <li key={pattern}>{meaning} <code className="data">{pattern}</code></li>
                  ))}
                </ul>
              </>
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
