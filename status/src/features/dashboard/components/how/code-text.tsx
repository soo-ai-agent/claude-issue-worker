export function CodeText({ text }: { readonly text: string }) {
  return (
    <>
      {text.split("`").map((part, index) => {
        const isBetweenBackticks = index % 2 === 1;
        return isBetweenBackticks ? <code key={index}>{part}</code> : part;
      })}
    </>
  );
}
