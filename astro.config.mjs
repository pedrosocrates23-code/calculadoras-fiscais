import { defineConfig } from 'astro/config';

// Altere `site` para o domínio final antes do deploy (usado por canonical e sitemap).
export default defineConfig({
  site: 'https://exemplo.com.br',
  compressHTML: true,
  build: {
    inlineStylesheets: 'auto',
  },
});
