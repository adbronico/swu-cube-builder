/** Follows a CSS media query. Gives what useSyncExternalStore needs. */
export function watchMedia(text: string) {
  const query = matchMedia(text);
  return {
    subscribe: (listener: () => void) => {
      query.addEventListener('change', listener);
      return () => query.removeEventListener('change', listener);
    },
    matches: () => query.matches,
  };
}
