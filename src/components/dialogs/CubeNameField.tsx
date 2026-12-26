interface Props {
  name: string;
  onChange: (name: string) => void;
  autoFocus?: boolean;
}

/** The text box for a cube's name. */
export function CubeNameField({ name, onChange, autoFocus }: Props) {
  return (
    <input
      id="name"
      aria-label="Cube name"
      autoFocus={autoFocus}
      required
      maxLength={80}
      value={name}
      onChange={(event) => onChange(event.target.value)}
      onFocus={(event) => event.target.select()}
    />
  );
}
