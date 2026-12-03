// renders N frames of scene.html with headless Chromium (SwiftShader, as on the Mac) and reports seconds per frame
import { chromium } from 'playwright';
import fs from 'fs';
const N = +process.argv[2] || 120, out = 'bench/frames';
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.goto('file://' + process.cwd() + '/bench/scene.html');
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  await p.evaluate(t => window.seek(t), i / 60);
  await p.screenshot({ path: `${out}/${String(i).padStart(5, '0')}.png` });
}
const spf = (Date.now() - t0) / 1000 / N;
console.log(JSON.stringify({ frames: N, sec_per_frame: +spf.toFixed(3), est_min_for_55s_at_60fps: +(spf * 3300 / 60).toFixed(1) }));
await b.close();
