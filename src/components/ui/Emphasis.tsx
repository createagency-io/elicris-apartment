/**
 * Renders `text` with one word set in gold italic, e.g.
 * <Emphasis text="serviced like a hotel." word="serviced" />
 */
export function Emphasis({
  text,
  word,
  className = "font-light italic text-brass-light",
}: {
  text: string;
  word?: string;
  className?: string;
}) {
  if (!word || !text.includes(word)) return <>{text}</>;
  const [before, ...rest] = text.split(word);
  return (
    <>
      {before}
      <em className={className}>{word}</em>
      {rest.join(word)}
    </>
  );
}
