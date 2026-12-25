/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Firebase project's settings, as JSON. Without them, the page has no accounts. */
  readonly VITE_FIREBASE_CONFIG?: string;
}
