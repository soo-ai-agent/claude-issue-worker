// 보고 하나에서 통과하지 못한 테스트의 이름과, 기대한 것과 실제로 나온 것을 보고 위에 따로 보여 준다
import { Section } from "@/components/ui/section";
import styles from "@/features/dashboard/components/issue/issue-test.module.css";
import { readFailedTests, readUnmetCriteria } from "@/features/tests/utils/test-report";

export function FailedTests({ report }: { report: string }) {
  const tests = readFailedTests(report);
  // 테스트 이름을 적지 않은 옛 보고에서는 통과하지 못한 완료 기준을 보여 준다
  const failed = tests.length > 0 ? tests : readUnmetCriteria(report);
  if (failed.length === 0) {
    return null;
  }
  const label = tests.length > 0 ? "실패한 테스트" : "통과하지 못한 것";
  return (
    <Section title={`${label} ${failed.length}개`} headingLevel={4}>
      <ul className={styles.failedTests}>
        {failed.map((item, index) => (
          <li key={index}>
            <strong>{item.name}</strong>
            {item.why !== "" && <p>{item.why}</p>}
          </li>
        ))}
      </ul>
    </Section>
  );
}
