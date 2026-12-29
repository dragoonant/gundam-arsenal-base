import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcDir = path.join(root, 'src');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk(srcDir);
const errors = [];

// Rule 21 banned sibling tokens + Rule 29 pixel ban
const forbiddenLook = [
  /Chakra Petch/i,
  /Cinzel/i,
  /Alegreya/i,
  /image-rendering:\s*pixelated/i,
  /lorecannae/i,
];

// Rule 8 native tooltip ban in TSX
const nativeTooltipAttr = /\btitle\s*=\s*["'{]/;
const svgTitleEl = /<title[\s>]/i;

let hasRule24Css = false;
let hasReleaseBadge = false;

for (const file of files) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  const text = fs.readFileSync(file, 'utf8');

  for (const pat of forbiddenLook) {
    if (pat.test(text)) errors.push(`Rule 21/29 violation in ${rel}: matched ${pat}`);
  }

  if (file.endsWith('.tsx')) {
    if (nativeTooltipAttr.test(text)) {
      errors.push(`Rule 8 violation in ${rel}: native HTML title attribute found`);
    }
    if (svgTitleEl.test(text)) {
      errors.push(`Rule 8 violation in ${rel}: SVG <title> element found`);
    }
    if (text.includes('data-testid="release-version-badge"')) {
      hasReleaseBadge = true;
    }
  }

  if (file.endsWith('.css')) {
    if (text.includes('user-select: none') && text.includes('-webkit-touch-callout: none')) {
      hasRule24Css = true;
    }
  }
}

if (files.some((f) => f.endsWith('.css')) && !hasRule24Css) {
  errors.push('Rule 24 violation: CSS missing user-select: none / -webkit-touch-callout: none');
}

if (files.some((f) => f.endsWith('HomeLobbyScreen.tsx')) && !hasReleaseBadge) {
  errors.push('Rule 42 violation: release-version-badge not found in HomeLobbyScreen.tsx');
}

if (errors.length > 0) {
  console.error('check:look FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`check:look PASS — scanned ${files.length} source files (Rule 8, 21, 24, 29, 42 clean).`);
