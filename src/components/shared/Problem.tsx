/** What went wrong, if anything. It is always there, because screen readers only announce changes in it. */
export function Problem({ text }: { text: string }) {
  return (
    <div className="over" role="alert">
      {text}
    </div>
  );
}
