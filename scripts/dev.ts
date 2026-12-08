// Dev server: Bun bundles index.html (TSX, CSS, assets) on request, with hot reloading.
import index from '../index.html';

const server = Bun.serve({
  port: Number(process.env.PORT ?? 5173),
  // Single-page app: every path renders the app shell
  routes: { '/*': index },
  development: { hmr: true, console: true },
});

console.log(`Star Wars Card Games dev server: ${server.url}`);
