// Renders the website's own timeline, frame by frame, to a 1080 x 1920 MP4: npm run video
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const FPS = 30, SECONDS = 45, FRAMES = FPS * SECONDS, WORKERS = 5;
const OUT = 'output/a-sky-full-of-us.mp4', AUDIO = 'assets/audio/a-sky-full-of-us.m4a';
if (!existsSync(AUDIO)) throw new Error('No music yet. Run: npm run music');
rmSync('.frames', { recursive: true, force: true });
mkdirSync('.frames');
mkdirSync('output', { recursive: true });

const site = await serve();
const browser = await chromium.launch();
let next = 0;
const started = Date.now();
await Promise.all(Array.from({ length: WORKERS }, async () => {
  // a 540 x 960 phone layout at double density is exactly 1080 x 1920
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => { throw e; });
  await page.goto(`${site.url}/?export`);
  await page.evaluate(() => window.filmReady);
  while (next < FRAMES) {
    const i = next++;
    await page.evaluate((t) => window.film.seek(t), i / FPS);
    await page.screenshot({ path: `.frames/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 98 });
    if (i % 150 === 0) console.log(`frame ${i} of ${FRAMES}, ${((Date.now() - started) / 1000).toFixed()}s`);
  }
}));
await browser.close();
site.close();

const made = readdirSync('.frames').length;
if (made !== FRAMES) throw new Error(`Expected ${FRAMES} frames, found ${made}`);

// a whisper of grain keeps the dark gradients from banding once WhatsApp compresses them
const done = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', '.frames/%05d.jpg', '-i', AUDIO,
  '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,noise=c0s=2:c0f=t,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-profile:v', 'high', '-level', '4.1',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
  '-c:a', 'aac', '-b:a', '192k', '-t', String(SECONDS), '-movflags', '+faststart', OUT], { stdio: 'inherit' });
if (done.status !== 0) throw new Error('FFmpeg failed');
rmSync('.frames', { recursive: true, force: true });
console.log(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_frames,duration:format=duration,size', '-of', 'compact', OUT]).toString());
