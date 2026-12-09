// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.sebastiannikol.de',
  // Keep the existing URLs (/work.html, /pages/bachelorarbeit.html, …)
  // so links and search rankings survive the migration.
  build: { format: 'file' },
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
