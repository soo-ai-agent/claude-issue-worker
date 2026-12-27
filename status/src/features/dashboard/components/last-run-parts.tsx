export function LastRunParts({ parts }: { parts: string[] }) {
  return (
    <>
      {parts.map((part, index) => (
        <span key={part}>
          {index === 0 ? null : " · "}
          <span className="data">{part}</span>
        </span>
      ))}
    </>
  );
}
