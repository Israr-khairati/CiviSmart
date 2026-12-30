import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const PRIVATE_PATHS = ['/dashboard', '/officer-dashboard', '/admin-dashboard', '/admin-portal', '/security', '/api/'];
const PUBLIC_PATHS = ['/', '/login', '/register', '/privacy', '/terms'];

/** robots.txt, sitemap.xml and the share image need the site's full address: set REACT_APP_SITE_URL. */
function siteFiles(siteUrl) {
  return {
    name: 'civismart-site-files',
    transformIndexHtml(html) {
      const tags = siteUrl
        ? `<meta property="og:url" content="${siteUrl}/" />\n    <meta property="og:image" content="${siteUrl}/share.png" />`
        : '';
      return html.replace('<!-- site-url -->', tags);
    },
    generateBundle() {
      const robots = ['User-agent: *', ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`)];
      if (siteUrl) {
        robots.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
        const urls = PUBLIC_PATHS.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`).join('\n');
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        });
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'REACT_APP_');
  const backend = process.env.BACKEND_URL || 'http://localhost:5005';
  return {
    plugins: [react(), siteFiles((env.REACT_APP_SITE_URL || '').replace(/\/+$/, ''))],
    envPrefix: 'REACT_APP_',
    server: {
      port: 3001,
      proxy: { '/api': backend, '/socket.io': { target: backend, ws: true } },
    },
    build: { outDir: 'build' },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/setupTests.js',
      restoreMocks: true,
    },
  };
});
