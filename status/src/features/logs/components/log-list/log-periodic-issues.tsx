import list from "./log-list.module.css";

const MAX_PERIODIC_ISSUES = 4;

export function LogPeriodicIssues({ numbers }: { numbers: number[] }) {
  if (numbers.length === 0) {
    return null;
  }
  const rest = numbers.length - MAX_PERIODIC_ISSUES;
  return (
    <span className={list.ink}>
      이슈{" "}
      <span className="data">
        {numbers
          .slice(0, MAX_PERIODIC_ISSUES)
          .map((number) => `#${number}`)
          .join(", ")}
      </span>
      {rest > 0 ? (
        <>
          {" "}
          외 <span className="data">{rest}</span>개
        </>
      ) : null}
    </span>
  );
}
