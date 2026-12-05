import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(process.cwd());
const env = {
  ...process.env,
  VITE_ORG_MODE: 'sadra',
  VITE_SECURE_VIEWER: 'true',
};

console.log('[SADRA Secure Build] Building locked SADRA desktop bundle...');
execSync('npx vite build', {
  cwd: rootDir,
  env,
  stdio: 'inherit',
});

const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
if (fs.existsSync(distHtmlPath)) {
  let html = fs.readFileSync(distHtmlPath, 'utf8');
  const title =
    'مشاهده امن پروپوزال‌های هوش مصنوعی (CPMAI) — شرکت صنعتی دریایی ایران (صدرا)';
  const desc =
    'نسخه دسکتاپ امن و محافظت‌شده پروپوزال‌های ۹۶، ۴۴ و ۱۲۸ ساعته هوش مصنوعی برای شرکت صنعتی دریایی ایران (صدرا)';
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${desc}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${title}" />`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${desc}" />`
  );
  fs.writeFileSync(distHtmlPath, html, 'utf8');
  console.log('[SADRA Secure Build] Updated dist/index.html metadata for SADRA.');
}
