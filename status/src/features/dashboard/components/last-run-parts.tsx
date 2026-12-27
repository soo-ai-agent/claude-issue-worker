export function LastRunParts({ parts }: { readonly parts: readonly string[] }) {
  return (
    <>
      {parts.map((part, index) => <span key={part}>{index === 0 ? null : " · "}<span className="data">{part}</span></span>)}
    </>
  );
}
