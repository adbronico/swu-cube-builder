import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Only this site's own files, plus the publisher's card pictures. A new picture source must be added here too. */
const POLICY: Record<string, string> = {
  'default-src': "'none'",
  'script-src': "'self'",
  'style-src': "'self'",
  'img-src': "'self' https://cdn.svc.asmodee.net",
  'connect-src': "'self'",
  'base-uri': "'none'",
  'form-action': "'none'",
};

/** The policy, plus what signing in needs if this version of the page has accounts. */
function policyFor(firebaseConfig: string | undefined): string {
  const policy = { ...POLICY };
  if (firebaseConfig) {
    const { authDomain } = JSON.parse(firebaseConfig);
    policy['script-src'] += ' https://apis.google.com';
    policy['connect-src'] +=
      ' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com';
    policy['frame-src'] = `https://${authDomain}`;
  }

  return Object.entries(policy)
    .map((part) => part.join(' '))
    .join('; ');
}

/** Adds the security policy to the built page. The development server needs scripts that it would block. */
const securityPolicy = (firebaseConfig: string | undefined): Plugin => ({
  name: 'security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: policyFor(firebaseConfig) },
      injectTo: 'head-prepend',
    },
  ],
});

const CONF = import.meta.dirname;
const PROJECT = path.join(CONF, '..');

export default defineConfig(({ mode }) => ({
  root: path.join(PROJECT, 'src'),
  envDir: CONF,
  // All that the development server may hand out. Saved cubes are not among them.
  server: {
    fs: {
      allow: ['src', 'data', 'icons', 'node_modules'].map((folder) => path.join(PROJECT, folder)),
    },
  },
  base: './', // works in any folder, such as /swu-cube-builder/ on GitHub Pages
  plugins: [react(), securityPolicy(loadEnv(mode, CONF).VITE_FIREBASE_CONFIG)],
  build: {
    outDir: path.join(PROJECT, 'dist'),
    emptyOutDir: true,
    target: 'es2023',
    assetsInlineLimit: 0, // the security policy only allows pictures from files
    chunkSizeWarningLimit: 2000, // the card list is most of it
    // The cards get a file of their own, so that a change to the code does not mean downloading them again.
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'cards', test: /[\\/]data[\\/]/ }] } },
    },
  },
}));
