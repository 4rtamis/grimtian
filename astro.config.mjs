import { defineConfig } from 'astro/config';

// https://astro.build
export default defineConfig({
  // If you deploy to a subpath (e.g. GitHub Pages project site),
  // set `site` and `base` here. For a root domain, leave as-is.
  // site: 'https://your-domain.example',
  // base: '/',
  compressHTML: true,
});
