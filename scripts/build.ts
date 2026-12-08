// Production build: bundle index.html and everything it imports into dist/.
import { rm } from 'node:fs/promises';
import { basename } from 'node:path';

const outdir = 'dist';
await rm(outdir, { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: ['./index.html'],
  outdir,
  target: 'browser',
  minify: true,
  // Absolute asset URLs so 404.html (served for any unknown path) still loads them
  publicPath: '/',
  define: { 'process.env.NODE_ENV': '"production"' },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

// GitHub Pages serves 404.html for unknown paths; make it the app shell too.
await Bun.write(`${outdir}/404.html`, Bun.file(`${outdir}/index.html`));
await Bun.write(`${outdir}/CNAME`, Bun.file('CNAME'));

for (const out of result.outputs) {
  console.log(`${(out.size / 1024).toFixed(1).padStart(8)} KB  ${outdir}/${basename(out.path)}`);
}
