// Serve the production build from dist/ (run `bun run build` first).
const dist = new URL('../dist/', import.meta.url);

const server = Bun.serve({
  port: Number(process.env.PORT ?? 4173),
  async fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
    const file = Bun.file(new URL(path || 'index.html', dist));
    if (path && !path.includes('..') && (await file.exists())) return new Response(file);
    return new Response(Bun.file(new URL('index.html', dist)), { headers: { 'Content-Type': 'text/html' } });
  },
});

console.log(`Preview of dist/: ${server.url}`);
