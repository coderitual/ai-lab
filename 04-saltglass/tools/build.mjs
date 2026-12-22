#!/usr/bin/env node
// Turns src/ and index.html into a page that needs no server-side anything: dist/. Has no dependencies, because the
// demo has none: it follows the imports from src/main.js, puts each module into a function of its own in the order
// they need each other, and writes one script.
//
//   node tools/build.mjs            dist/index.html, dist/app-<hash>.js, and what lies in public/
//   node tools/build.mjs --single   also dist-single/saltglass.html, everything in one file
//
// What it understands is what this source uses: relative imports of names (with `as`) or of a whole module, and
// exports in front of a declaration, in braces, or as default. Anything else stops the build with a message.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const single = process.argv.includes('--single');

const IMPORT = /^import\s+(?:(\*\s+as\s+\w+)|(\{[^}]*\})|(\w+))\s+from\s+'([^']+)';[ \t]*(?:\/\/.*)?$/gm;
const names = (braces) =>
  braces
    .slice(1, -1)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [a, b] = s.split(/\s+as\s+/);
      return [a, b || a];
    });

/** @returns {{name: string, code: string}[]} modules, each after those it needs */
export function gather(entry) {
  const done = new Map(),
    order = [];
  const visit = (file, from) => {
    if (done.has(file)) {
      if (done.get(file) === 'open')
        throw new Error(`${relative(root, file)} and ${relative(root, from)} import each other`);
      return;
    }
    done.set(file, 'open');
    const src = readFileSync(file, 'utf8'),
      id = (f) =>
        'm_' +
        relative(join(root, 'src'), f)
          .replace(/\.js$/, '')
          .replace(/[^a-z0-9]/gi, '_');
    const takes = [];
    let code = src.replace(IMPORT, (all, star, braces, def, path) => {
      if (!path.startsWith('.')) throw new Error(`${relative(root, file)}: "${path}" is not in this folder`);
      const f = resolve(dirname(file), path);
      visit(f, file);
      takes.push(id(f));
      if (star) return `const ${star.split(/\s+/)[2]} = ${id(f)};`;
      if (def) return `const ${def} = ${id(f)}.default;`;
      return `const { ${names(braces)
        .map(([a, b]) => (a === b ? a : `${a}: ${b}`))
        .join(', ')} } = ${id(f)};`;
    });
    if (/^\s*import\b/m.test(code.replace(/`[\s\S]*?`/g, '')))
      throw new Error(`${relative(root, file)}: an import this build does not understand`);
    const out = [];
    code = code.replace(/^export\s+default\s+/gm, () => {
      out.push('default: _default');
      return 'const _default = ';
    });
    code = code.replace(/^export\s+(async\s+function|function|class|const|let)\s+(\w+)/gm, (all, kind, n) => {
      out.push(n);
      return `${kind} ${n}`;
    });
    // several in one declaration: export const A = 1, B = 2;
    for (const m of src.matchAll(/^export\s+const\s+\w+\s*=/gm))
      out.push(...furtherNames(src, m.index + m[0].length));
    code = code.replace(/^export\s+(\{[^}]*\})(?:\s+from\s+'([^']+)')?;[ \t]*$/gm, (all, braces, path) => {
      if (path) {
        const f = resolve(dirname(file), path);
        visit(f, file);
        for (const [a, b] of names(braces)) out.push(`${b}: ${id(f)}.${a}`);
        return '';
      }
      for (const [a, b] of names(braces)) out.push(a === b ? a : `${b}: ${a}`);
      return '';
    });
    if (/^export\b/m.test(code)) throw new Error(`${relative(root, file)}: an export this build does not understand`);
    done.set(file, 'done');
    order.push({
      name: relative(root, file),
      code: `// ${relative(join(root, 'src'), file)}\nconst ${id(file)} = (() => {\n${squeeze(code)}\nreturn { ${[...new Set(out)].join(', ')} };\n})();`,
    });
  };
  visit(entry, entry);
  return order;
}
/** Names declared after the first in `const a = 1, b = [2, 3], c = f(4, 5);`, read from behind the first `=`. */
function furtherNames(src, from) {
  const found = [];
  for (let i = from, depth = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') i = endOfQuote(src, i);
    else if (c === '/' && src[i + 1] === '/') i = src.indexOf('\n', i);
    else if (c === '/' && src[i + 1] === '*') i = src.indexOf('*/', i) + 1;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ';' && !depth) break;
    else if (c === ',' && !depth) {
      const m = /^\s*(\w+)\s*=(?!=|>)/.exec(src.slice(i + 1, i + 200));
      if (m) found.push(m[1]);
    }
  }
  return found;
}
/** Where the quoted text that begins at i ends; in a template also past every ${…} with quotes of its own. */
function endOfQuote(src, i) {
  const q = src[i];
  for (i++; src[i] !== q; i++) {
    if (src[i] === '\\') i++;
    else if (q === '`' && src[i] === '$' && src[i + 1] === '{') {
      let depth = 1;
      for (i += 2; depth; i++) {
        if (src[i] === "'" || src[i] === '"' || src[i] === '`') i = endOfQuote(src, i);
        else if (src[i] === '{') depth++;
        else if (src[i] === '}') depth--;
      }
      i--;
    }
  }
  return i;
}
/** Leaves out comments that have lines to themselves, and what stands before the first letter of a line. */
const squeeze = (s) =>
  s
    .replace(/^[ \t]*\/\*\*?(?:(?!\*\/)[\s\S])*\*\/[ \t]*\n/gm, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'))
    .join('\n');

export function bundle() {
  const modules = gather(join(root, 'src/main.js'));
  return `// Saltglass. Built from src/ by tools/build.mjs; read the source there.\n(() => {\n'use strict';\n${modules.map((m) => m.code).join('\n')}\n})();\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const js = bundle(),
    hash = createHash('sha256').update(js).digest('hex').slice(0, 10),
    out = join(root, 'dist');
  const site = process.env.VITE_SITE_URL || '';
  let html = readFileSync(join(root, 'index.html'), 'utf8');
  if (site) html = html.replace('content="og.jpg"', `content="${site}og.jpg"`); // previews want the whole address
  const tag = '<script type="module" src="./src/main.js"></script>';
  if (!html.includes(tag)) throw new Error('index.html no longer loads src/main.js the way this build expects');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `app-${hash}.js`), js);
  writeFileSync(join(out, 'index.html'), html.replace(tag, `<script defer src="./app-${hash}.js"></script>`));
  const pub = join(root, 'public');
  if (existsSync(pub)) for (const f of readdirSync(pub)) cpSync(join(pub, f), join(out, f), { recursive: true });
  console.log(`dist/index.html, dist/app-${hash}.js (${(js.length / 1024).toFixed(0)} KB)`);
  if (single) {
    const dir = join(root, 'dist-single');
    mkdirSync(dir, { recursive: true });
    const one = html
      .replace(tag, () => `<script>\n${js.replace(/<\/(script)/gi, '<\\/$1')}</script>`)
      .replace(/^<meta (property="og:|name="twitter:).*\n/gm, '');
    writeFileSync(join(dir, 'saltglass.html'), one);
    console.log(`dist-single/saltglass.html (${(one.length / 1024).toFixed(0)} KB)`);
  }
}
