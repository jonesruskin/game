// One codebase, separate builds: vite build --mode crazygames|web. The target picks its platform adapter at build time.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const TARGETS = ['crazygames', 'web'] as const;
const SDK: Record<string, string> = {
  crazygames: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
  web: '',
};
export default defineConfig(({ mode }) => {
  const target = (TARGETS as readonly string[]).includes(mode) ? mode : 'web';
  return {
    base: './',
    resolve: { alias: { '@platform': fileURLToPath(new URL(`./src/platform/${target}.ts`, import.meta.url)) } },
    define: { __TARGET__: JSON.stringify(target) },
    build: { outDir: `dist/${target}`, emptyOutDir: true, target: 'es2020', chunkSizeWarningLimit: 2000, assetsInlineLimit: 0 },
    plugins: [{ name: 'thawling-target', transformIndexHtml: (html: string) => html.replace('<!--SDK-->', SDK[target]) }],
    server: { port: 5174, host: true },
  };
});
