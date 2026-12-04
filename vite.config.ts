import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    // Relative base ('./') ensures built assets (./assets/index-*.js and ./assets/index-*.css)
    // load properly on both root domains (Netlify / Cloud Run) and GitHub Pages repository subpaths (/<repo-name>/).
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/, generates 404.html + .nojekyll for GitHub Pages SPA support,
      // and mirrors the production bundle to docs/ and assets/smartcare-app.* so GitHub Pages works
      // whether configured via GitHub Actions, /docs branch, or /(root) branch.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        transformIndexHtml(html: string): string {
          return html.replace(
            /<script data-gh-pages-root-fallback[\s\S]*?<\/script>/g,
            ''
          );
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir)) {
            if (fs.existsSync(srcAssets)) {
              fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
            }
            const indexHtml = path.resolve(distDir, 'index.html');
            const notFoundHtml = path.resolve(distDir, '404.html');
            if (fs.existsSync(indexHtml)) {
              fs.cpSync(indexHtml, notFoundHtml, {force: true});
            }
            fs.writeFileSync(path.resolve(distDir, '.nojekyll'), '');
            fs.writeFileSync(path.resolve(__dirname, '.nojekyll'), '');

            // Emit deterministic bundle copies in dist/assets/ and root assets/ for GitHub Pages /(root) branch mode
            const builtAssetsDir = path.resolve(distDir, 'assets');
            const rootAssetsDir = path.resolve(__dirname, 'assets');
            if (fs.existsSync(builtAssetsDir)) {
              fs.mkdirSync(rootAssetsDir, {recursive: true});
              const files = fs.readdirSync(builtAssetsDir);
              const jsFile = files.find((f) => f.startsWith('index-') && f.endsWith('.js'));
              const cssFile = files.find((f) => f.startsWith('index-') && f.endsWith('.css'));
              if (jsFile) {
                fs.cpSync(
                  path.resolve(builtAssetsDir, jsFile),
                  path.resolve(builtAssetsDir, 'smartcare-app.js'),
                  {force: true}
                );
                fs.cpSync(
                  path.resolve(builtAssetsDir, jsFile),
                  path.resolve(rootAssetsDir, 'smartcare-app.js'),
                  {force: true}
                );
              }
              if (cssFile) {
                fs.cpSync(
                  path.resolve(builtAssetsDir, cssFile),
                  path.resolve(builtAssetsDir, 'smartcare-app.css'),
                  {force: true}
                );
                fs.cpSync(
                  path.resolve(builtAssetsDir, cssFile),
                  path.resolve(rootAssetsDir, 'smartcare-app.css'),
                  {force: true}
                );
              }
            }

            // Mirror dist/ into docs/ so GitHub Pages "Deploy from a branch -> /docs" also works out of the box
            const docsDir = path.resolve(__dirname, 'docs');
            fs.cpSync(distDir, docsDir, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
