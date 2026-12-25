/** The class name for a count: nothing yet, below its target, on it, or above it. */
export function progress(count: number, goal: number): string {
  if (count > goal) {
    return 'over';
  }
  if (!count) {
    return 'zero';
  }
  return count === goal ? 'done' : '';
}
