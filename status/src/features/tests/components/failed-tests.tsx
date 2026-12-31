import type { JSX } from "react";
import type { FailedTest } from "@/features/tests/types/failed-test";
import { Section } from "@/components/ui/section";
import styles from "@/features/dashboard/components/issue/issue-test.module.css";
import { readFailedTests, readUnmetCriteria } from "@/features/tests/utils/test-report";

export function FailedTests({ report }: { report: string }): JSX.Element {
  const tests: FailedTest[] = readFailedTests(report);
  const hasTestNames: boolean = tests.length > 0;
  const failed: FailedTest[] = hasTestNames ? tests : readUnmetCriteria(report);
  if (failed.length === 0) {
    return <></>;
  }
  const label: "통과하지 못한 것" | "실패한 테스트" = hasTestNames ? "실패한 테스트" : "통과하지 못한 것";
  return (
    <Section title={`${label} ${failed.length}개`} headingLevel={4}>
      <ul className={styles.failedTests}>
        {failed.map(
          (item: FailedTest, index: number): JSX.Element => (
            <li key={index}>
              <strong>{item.name}</strong>
              {item.why !== "" ? <p>{item.why}</p> : <></>}
            </li>
          ),
        )}
      </ul>
    </Section>
  );
}
