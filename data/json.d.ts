declare module '*.json' {
  const set: import('../src/types.ts').CardSet;
  export default set;
}
