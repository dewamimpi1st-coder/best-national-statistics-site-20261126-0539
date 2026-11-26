// make.fun static-site dossier helper for Node 22 (stdlib only, erasable
// TypeScript: run as-is under `node main.ts`, no flags, no build, no install).
//
// Adapted in-session for a static-site entry (app/ + screenshots/) from the
// shape of our own kit's board-dossier helper. It is NOT byte-identical to
// this competition's kit file: the walk covers app/ instead of dashboard/,
// the text cap and image caps are parameters, and the section layout is
// written fresh here. Import it:
//
//   import { buildDossier } from './vendor/makefun-frontend.ts';
//   writeFileSync('dossier.json', buildDossier('.', { text_max_bytes: 65536 }));
//
// buildDossier(dir, caps) returns canonical JSON bytes (schema
// "makefun/dossier/v1") describing dir: the PNG/JPEG files in
// dir/screenshots/ (first, by name, is the cover) as {name, media_type,
// sha256, base64}, plus a text block: a "## Site" inventory of every file
// under dir/app/ (path + size), then "## Source" with each text file's
// contents in a fenced block, in path order. The text holds at most
// caps.text_max_bytes UTF-8 bytes: files that fit go in whole; the first
// that does not fit goes in up to its last complete line that fits (fence
// closed, then a line naming the hidden lines), or is skipped when not one
// line fits; a final line names how many whole files and bytes were left
// out. Files whose extension is not .html .css .js .json .mjs .svg .md .txt
// are inventoried only, never shown as source.
//
// buildDossier throws DossierError on an empty screenshots/ directory, a
// screenshot that is not a whole PNG or JPEG, a bad file name, a file past
// its byte cap, too many files or screenshots, a text cap too small to hold
// the inventory block and the cut line, or a dossier past 4 MiB.

import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';

export const DOSSIER_SCHEMA = 'makefun/dossier/v1';
export const DOSSIER_MAX_BYTES = 4 * 1024 * 1024;
export const DOSSIER_MAX_IMAGES = 8;
export const PLAIN_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
export const TEXT_FILE = /\.(?:html|css|js|json|mjs|svg|md|txt)$/;

export interface DossierCaps {
  text_max_bytes: number;
  screenshots?: { max: number; max_bytes: number };
  site?: { max_files: number; max_bytes: number };
}

export class DossierError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DossierError';
  }
}

const sha256Hex = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const byteLength = (s: string): number => Buffer.byteLength(s, 'utf8');

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
const opensWith = (bytes: Uint8Array, magic: readonly number[]): boolean =>
  bytes.length >= magic.length && magic.every((b, i) => bytes[i] === b);

function readCapped(path: string, cap: number, what: string): Uint8Array {
  let st;
  try {
    st = lstatSync(path);
  } catch {
    throw new DossierError(`buildDossier: ${what} cannot be read`);
  }
  if (!st.isFile()) throw new DossierError(`buildDossier: ${what} is not a regular file`);
  if (st.size > cap) throw new DossierError(`buildDossier: ${what} is ${st.size} bytes, over the ${cap} a dossier reads`);
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch {
    throw new DossierError(`buildDossier: ${what} is not a regular file`);
  }
  try {
    const now = fstatSync(fd).size;
    if (now > cap) throw new DossierError(`buildDossier: ${what} is ${now} bytes, over the ${cap} a dossier reads`);
    const buf = Buffer.alloc(now);
    let at = 0;
    while (at < buf.length) {
      const n = readSync(fd, buf, at, buf.length - at, at);
      if (n === 0) break;
      at += n;
    }
    return new Uint8Array(buf.buffer, buf.byteOffset, at);
  } finally {
    closeSync(fd);
  }
}

function lineCount(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  let n = 0;
  for (const b of bytes) if (b === 0x0a) n++;
  return bytes[bytes.length - 1] === 0x0a ? n : n + 1;
}

function fenceFor(body: string): string {
  let longest = 0;
  for (const run of body.match(/`+/g) ?? []) longest = Math.max(longest, run.length);
  return '`'.repeat(Math.max(3, longest + 1));
}

function languageOf(path: string): string {
  const ext = path.slice(path.lastIndexOf('.') + 1);
  return ext === 'mjs' ? 'js' : ext;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError(`canonicalJson: ${value} is not a finite number`);
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new TypeError('canonicalJson: only plain objects and arrays');
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort(byCodeUnit)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(',')}}`;
  }
  throw new TypeError(`canonicalJson: a ${typeof value} has no JSON form`);
}

interface SiteFile {
  path: string;
  size: number;
}

function siteFiles(root: string, caps: { max_files: number; max_bytes: number } | null): SiteFile[] {
  let st;
  try {
    st = lstatSync(root);
  } catch {
    throw new DossierError('buildDossier: no app/ directory: the site and its source are what the judge reads');
  }
  if (!st.isDirectory()) throw new DossierError('buildDossier: app is not a directory');
  const out: SiteFile[] = [];
  let bytes = 0;
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    for (const e of readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true })) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      if (e.isDirectory()) {
        if (e.name.startsWith('.')) throw new DossierError(`buildDossier: app/${p} is a dot-directory`);
        stack.push(p);
      } else if (e.isFile()) {
        if (!PLAIN_NAME.test(e.name)) throw new DossierError(`buildDossier: app/${p}: a file name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
        const size = lstatSync(join(root, p)).size;
        out.push({ path: p, size });
        bytes += size;
        if (caps !== null && out.length > caps.max_files) throw new DossierError(`buildDossier: app/ holds more than the ${caps.max_files} files it may`);
        if (caps !== null && bytes > caps.max_bytes) throw new DossierError(`buildDossier: app/'s files come to more than the ${caps.max_bytes} bytes they may`);
      } else {
        throw new DossierError(`buildDossier: app/${p} is neither a file nor a directory`);
      }
    }
  }
  return out.sort((a, b) => byCodeUnit(a.path, b.path));
}

export function buildDossier(dir: string, caps: DossierCaps): Uint8Array {
  const max = caps.text_max_bytes;
  if (!Number.isSafeInteger(max) || max <= 0) throw new DossierError(`buildDossier: caps.text_max_bytes must be a positive integer, not ${String(max)}`);

  const files = siteFiles(join(dir, 'app'), caps.site ?? null);

  let shotNames: string[];
  try {
    shotNames = readdirSync(join(dir, 'screenshots'), { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort(byCodeUnit);
  } catch (err) {
    if ((err as { code?: string }).code === 'ENOENT') throw new DossierError('buildDossier: no screenshots/ directory: the first screenshot is the cover');
    throw new DossierError('buildDossier: screenshots/ cannot be read');
  }
  if (shotNames.length === 0) throw new DossierError('buildDossier: screenshots/ holds no image: the first is the cover');
  const shotMax = caps.screenshots?.max ?? DOSSIER_MAX_IMAGES;
  const shotBytes = caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES;
  if (shotNames.length > shotMax) throw new DossierError(`buildDossier: screenshots/ holds ${shotNames.length} files, over the ${shotMax} allowed`);
  const images = shotNames.map((name) => {
    if (!PLAIN_NAME.test(name)) throw new DossierError(`buildDossier: screenshots/${name}: a bad name`);
    const bytes = readCapped(join(dir, 'screenshots', name), shotBytes, `screenshots/${name}`);
    const media_type = opensWith(bytes, PNG_MAGIC) ? 'image/png' : opensWith(bytes, JPEG_MAGIC) ? 'image/jpeg' : null;
    if (media_type === null) throw new DossierError(`buildDossier: screenshots/${name} is neither a PNG nor a JPEG`);
    return { name, media_type, sha256: sha256Hex(bytes), base64: Buffer.from(bytes).toString('base64') };
  });

  const head = [
    '## Site',
    '',
    `Files: ${files.length} (${files.reduce((n, f) => n + f.size, 0)} bytes)`,
    ...files.map((f) => `- ${f.path} (${f.size} bytes)`),
    '',
    '## Source',
    '',
    '',
  ].join('\n');

  const shown = files.filter((f) => TEXT_FILE.test(f.path));
  interface Section {
    heading: string;
    block: string | null;
    size: number;
    bytes: number;
    lines: number;
    text: string;
    fence: string;
    lang: string;
  }
  const sections: Section[] = shown.map((f) => {
    const bytes = readCapped(join(dir, 'app', f.path), DOSSIER_MAX_BYTES, `app/${f.path}`);
    const lines = lineCount(bytes);
    const heading = `### ${f.path}\n\n${bytes.length} bytes, ${lines} line${lines === 1 ? '' : 's'}\n\n`;
    if (bytes.length === 0) return { heading, block: null, size: byteLength(heading), bytes: 0, lines, text: '', fence: '', lang: '' };
    const text = new TextDecoder('utf-8').decode(bytes);
    const fence = fenceFor(text);
    const lang = languageOf(f.path);
    const block = `${fence}${lang}\n${text}${text.endsWith('\n') ? '' : '\n'}${fence}\n\n`;
    return { heading, block, size: byteLength(heading) + byteLength(block), bytes: bytes.length, lines, text, fence, lang };
  });

  const restBytes = new Array<number>(sections.length + 1).fill(0);
  for (let k = sections.length - 1; k >= 0; k--) restBytes[k] = restBytes[k + 1]! + (k + 1 < sections.length ? sections[k + 1]!.bytes : 0);
  const cutLine = (count: number, bytes: number): string => `[Cut at ${max} bytes: ${count} file${count === 1 ? '' : 's'} and ${bytes} bytes left out.]\n`;

  let out = head;
  let used = byteLength(head);
  if (used + byteLength(cutLine(0, 0)) > max) throw new DossierError(`buildDossier: caps.text_max_bytes ${max} cannot hold even the Site block and the cut line`);
  let kept = 0;
  for (; kept < sections.length; kept++) {
    const s = sections[kept]!;
    const restCount = sections.length - kept - 1;
    const tail = restCount === 0 ? 0 : byteLength(cutLine(restCount, restBytes[kept]!));
    if (used + s.size + tail > max) break;
    out += s.block === null ? s.heading : `${s.heading}${s.block}`;
    used += s.size;
  }
  if (kept < sections.length) {
    const first = sections[kept]!;
    const restCount = sections.length - kept - 1;
    const after = restBytes[kept]!;
    if (first.block !== null) {
      // Cut inside this file: keep whole lines that fit, close the fence, name the hidden lines.
      const lines = first.text.split('\n');
      const open = `${first.fence}${first.lang}\n`;
      const close = `${first.fence}\n\n`;
      const note = (k: number): string => `[${first.lines - k} of this file's ${first.lines} lines not shown.]\n`;
      const fixed = byteLength(first.heading) + byteLength(open) + byteLength(close);
      let best = 0;
      let shownBytes = 0;
      let raw = 0;
      const rawBytes = Buffer.from(first.text, 'utf8');
      for (let k = 1; k < first.lines; k++) {
        shownBytes += byteLength(lines[k - 1]!) + 1;
        raw = rawBytes.indexOf(0x0a, raw) + 1;
        const hidden = first.bytes - raw;
        if (fixed + shownBytes + byteLength(note(k)) + byteLength(cutLine(restCount, after + hidden)) <= max - used) best = k;
      }
      if (best > 0) {
        let rawEnd = 0;
        for (let k = 0; k < best; k++) rawEnd = rawBytes.indexOf(0x0a, rawEnd) + 1;
        const headText = lines.slice(0, best).map((l) => `${l}\n`).join('');
        out += `${first.heading}${open}${headText}${close}${note(best)}${cutLine(restCount, after + (first.bytes - rawEnd))}`;
      } else {
        out += cutLine(restCount + 1, after + first.bytes);
      }
    } else {
      out += cutLine(restCount + 1, after + first.bytes);
    }
  }
  if (byteLength(out) > max) throw new DossierError('buildDossier: caps.text_max_bytes cannot hold the text');

  const doc = { schema: DOSSIER_SCHEMA, cover: 0, text: out.replace(/\n+$/, '\n'), images };
  const bytes = Buffer.from(canonicalJson(doc), 'utf8');
  if (bytes.length > DOSSIER_MAX_BYTES) throw new DossierError(`buildDossier: the dossier is ${bytes.length} bytes, over the ${DOSSIER_MAX_BYTES} one holds`);
  return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length);
}
