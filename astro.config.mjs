// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// Preview builds (published as a Claude artifact) can't use names that start
// with "_", so they put assets in /assets and strip leading underscores.
const preview = process.env.PREVIEW_BUILD === 'true';
/** @param {string} n */
const strip = (n) => n.replace(/(^|\/)_+/g, '$1');

export default defineConfig({
  site: 'https://www.sebastiannikol.de',
  // Keep the existing URLs (/work.html, /pages/bachelorarbeit.html, …)
  // so links and search rankings survive the migration.
  build: { format: 'file', ...(preview && { assets: 'assets' }) },
  ...(preview && {
    vite: {
      build: {
        rollupOptions: {
          output: {
            chunkFileNames: (c) => `assets/${strip(c.name)}.[hash].js`,
            entryFileNames: (c) => `assets/${strip(c.name)}.[hash].js`,
            assetFileNames: (a) => `assets/${strip((a.names?.[0] ?? 'asset').replace(/\.[^.]+$/, ''))}.[hash][extname]`,
          },
        },
      },
    },
  }),
  trailingSlash: 'never',
  integrations: [
    react(),
    mdx(),
    sitemap({
      filter: (page) => !page.includes('/styleguide'),
      // build.format 'file' → pages live at /name.html; match the canonicals.
      serialize: (item) => ({ ...item, url: item.url.replace(/([^/])$/, '$1.html') }),
    }),
  ],
  image: { responsiveStyles: true },
});
