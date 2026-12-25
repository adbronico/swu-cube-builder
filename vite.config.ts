import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// Only this site's own files, plus the publisher's card pictures. A new picture source must be added here too.
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://cdn.svc.asmodee.net; connect-src 'self'; base-uri 'none'; form-action 'none'";

/** Adds the security policy to the built page. The development server needs scripts that it would block. */
const securityPolicy: Plugin = {
  name: 'security-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
};

export default defineConfig({
  base: './', // works in any folder, such as /swu-cube-builder/ on GitHub Pages
  plugins: [react(), securityPolicy],
  build: {
    target: 'es2023',
    assetsInlineLimit: 0, // the security policy only allows pictures from files
    chunkSizeWarningLimit: 2000, // the card list is most of it
    // The cards get a file of their own, so that a change to the code does not mean downloading them again.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'cards', test: /[\\/]data[\\/]/ }] } } },
  },
});
