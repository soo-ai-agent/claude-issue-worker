export function LogFactValue({ value }: { value: string }) {
  const index = value.indexOf(" — ");
  if (index === -1) {
    return <>{value}</>;
  }
  return (
    <>
      {value.slice(0, index)} <span className="data-muted">{value.slice(index + 3)}</span>
    </>
  );
}
