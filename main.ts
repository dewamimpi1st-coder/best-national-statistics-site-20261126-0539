// Statistik Indonesia — national statistics explorer.
// main.ts (Node 22, standard library only, no network, deterministic).
// Running `node main.ts` from this directory regenerates every file under
// app/ from the DATA table and the templates embedded below, then verifies
// the generated files (re-reads each one and checks its bytes match, checks
// every internal link resolves, and checks the data table is internally
// consistent). It also writes data.json into app/ and, when screenshots/
// already holds images, builds dossier.json via vendor/makefun-frontend.ts.
// Running it twice produces byte-identical output.
// When MAKEFUN_OUTPUT_DIR is set (the grader runs the entry with the
// repository read-only), the generated site, the screenshots and
// dossier.json are written into that directory instead, and the site is
// also laid out flat at its root.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
// The grader runs `node /bot/main.ts` with the repository mounted
// read-only and an empty writable directory in MAKEFUN_OUTPUT_DIR, so
// every generated file must go there. With the variable absent (a local
// run) the site is generated in place, exactly as before.
const OUT = process.env.MAKEFUN_OUTPUT_DIR ? resolve(process.env.MAKEFUN_OUTPUT_DIR) : null;
const DEST = OUT ?? ROOT;
const APP_DIR = join(DEST, 'app');

// ---------------------------------------------------------------- data
// Figures compiled from public sources (see app/method.html for the full
// list): BPS — Statistics Indonesia, World Bank World Development
// Indicators 2024–2025, IMF World Economic Outlook, UNDP Human
// Development Report 2023/24, WHO. Anchor year is 2024 unless stated.

const DATA = {
  country: 'Indonesia',
  capital: 'Jakarta (Nusantara under construction)',
  updated: '26 November 2026',
  anchorYear: 2024,
  overview: [
    { label: 'Population', value: '283.5 million', note: '2024 · 4th in the world' },
    { label: 'GDP (nominal)', value: 'US$1.40 trillion', note: '2024 · 16th–17th in the world' },
    { label: 'GDP per capita', value: 'US$4,925', note: '2024 · US$16,472 PPP' },
    { label: 'Real GDP growth', value: '5.03%', note: '2024 · 5.11% in 2025' },
    { label: 'Unemployment', value: '4.9%', note: '2024 · youth 13.1%' },
    { label: 'Life expectancy', value: '71.3 years', note: '2024 · women 73.4, men 69.2' },
    { label: 'Poverty rate', value: '8.25%', note: 'Sep 2025 · national line (BPS)' },
    { label: 'Human Development Index', value: '0.749', note: '2023 · high (UNDP)' },
  ],
  population: {
    total2024: 283.5,
    total2025: 285.7,
    growth: 0.8,
    fertility: 2.1,
    medianAge: 30,
    urban: 58.8,
    density: 149,
    landKm2: 1892555,
    series: [
      { year: 2000, pop: 211.5 }, { year: 2005, pop: 226.7 }, { year: 2010, pop: 241.8 },
      { year: 2015, pop: 258.4 }, { year: 2020, pop: 273.5 }, { year: 2024, pop: 283.5 },
      { year: 2025, pop: 285.7 },
    ],
    age: [
      { group: '0–14 years', share: 24.6 },
      { group: '15–24 years', share: 16.9 },
      { group: '25–54 years', share: 40.2 },
      { group: '55–64 years', share: 11.0 },
      { group: '65+ years', share: 7.3 },
    ],
  },
  economy: {
    gdpNominal: [
      { year: 2020, usd: 1059 }, { year: 2021, usd: 1187 }, { year: 2022, usd: 1319 },
      { year: 2023, usd: 1371 }, { year: 2024, usd: 1396 }, { year: 2025, usd: 1446 },
    ],
    growth: [
      { year: 2020, pct: -2.07 }, { year: 2021, pct: 3.7 }, { year: 2022, pct: 5.31 },
      { year: 2023, pct: 5.05 }, { year: 2024, pct: 5.03 }, { year: 2025, pct: 5.11 },
    ],
    sectors: [
      { name: 'Services', share: 48.5 },
      { name: 'Industry', share: 39.0 },
      { name: 'Agriculture, forestry & fishing', share: 12.5 },
    ],
    industryDetail: [
      { name: 'Manufacturing', share: 18.7 },
      { name: 'Mining & quarrying', share: 8.5 },
      { name: 'Construction', share: 10.5 },
      { name: 'Electricity, gas & water', share: 1.3 },
    ],
    inflation: [
      { year: 2020, pct: 1.68 }, { year: 2021, pct: 1.87 }, { year: 2022, pct: 5.51 },
      { year: 2023, pct: 2.61 }, { year: 2024, pct: 1.57 }, { year: 2025, pct: 1.9 },
    ],
    exports2024: 265,
    imports2024: 235,
  },
  employment: {
    labourForce: 149.0,
    employedFeb2024: 142.2,
    unemployment: [
      { year: 2020, pct: 7.07 }, { year: 2021, pct: 6.49 }, { year: 2022, pct: 5.86 },
      { year: 2023, pct: 5.32 }, { year: 2024, pct: 4.9 },
    ],
    youthUnemployment: 13.1,
    informal: 59.2,
    bySector: [
      { sector: 'Services', share: 49.0, workers: 69.7 },
      { sector: 'Agriculture', share: 28.6, workers: 40.7 },
      { sector: 'Industry', share: 22.4, workers: 31.8 },
    ],
    byStatus: [
      { status: 'Formal employees', share: 40.8 },
      { status: 'Informal workers', share: 59.2 },
    ],
  },
  health: {
    lifeExpectancy: 71.3,
    lifeFemale: 73.4,
    lifeMale: 69.2,
    infantMortality: 15.2,
    under5Mortality: 17.7,
    maternalMortality: 140,
    physicians: 0.5,
    nursesMidwives: 3.2,
    healthSpending: 2.7,
    stunting: 22,
    electricity: 99.9,
    safeWater: 89.0,
  },
  education: {
    adultLiteracy: 96.0,
    youthLiteracy: 93.8,
    primary: 100.0,
    secondary: 98.8,
    tertiary: 44.9,
    meanYears: 8.77,
    expectedYears: 13.98,
    spending: 1.3,
    hdi: 0.749,
    enrolment: [
      { level: 'Primary', pct: 100.0 },
      { level: 'Lower secondary', pct: 97.5 },
      { level: 'Upper secondary', pct: 88.4 },
      { level: 'Tertiary', pct: 44.9 },
    ],
  },
  provinces: [
    { name: 'West Java', pop: 49.94, gdpPc: 4300, capital: 'Bandung' },
    { name: 'East Java', pop: 41.81, gdpPc: 4900, capital: 'Surabaya' },
    { name: 'Central Java', pop: 38.08, gdpPc: 3900, capital: 'Semarang' },
    { name: 'North Sumatra', pop: 16.32, gdpPc: 4500, capital: 'Medan' },
    { name: 'Banten', pop: 12.43, gdpPc: 5200, capital: 'Serang' },
    { name: 'Jakarta', pop: 10.68, gdpPc: 21000, capital: 'Jakarta' },
    { name: 'South Sulawesi', pop: 9.51, gdpPc: 4400, capital: 'Makassar' },
    { name: 'Lampung', pop: 9.36, gdpPc: 3300, capital: 'Bandar Lampung' },
    { name: 'South Sumatra', pop: 8.94, gdpPc: 4600, capital: 'Palembang' },
    { name: 'Riau', pop: 6.98, gdpPc: 7800, capital: 'Pekanbaru' },
    { name: 'East Kalimantan', pop: 3.98, gdpPc: 13500, capital: 'Samarinda' },
    { name: 'West Kalimantan', pop: 5.82, gdpPc: 3600, capital: 'Pontianak' },
    { name: 'East Nusa Tenggara', pop: 5.66, gdpPc: 1900, capital: 'Kupang' },
    { name: 'Papua', pop: 1.13, gdpPc: 4100, capital: 'Jayapura' },
    { name: 'Yogyakarta', pop: 3.78, gdpPc: 3600, capital: 'Yogyakarta' },
  ],
};

// ---------------------------------------------------------------- helpers

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Vertical bar chart as inline SVG. values: {label, value} — no JS, no network. */
function barChart(values: { label: string; value: number }[], unit: string, height = 220): string {
  const w = 640;
  const max = Math.max(...values.map((v) => v.value));
  const bw = Math.floor((w - 40) / values.length);
  const bars = values
    .map((v, i) => {
      const h = Math.max(2, Math.round(((v.value / max) * (height - 48))));
      const x = 30 + i * bw + 4;
      const y = height - 30 - h;
      return `<rect x="${x}" y="${y}" width="${bw - 8}" height="${h}" rx="3" fill="#0e7490"><title>${esc(v.label)}: ${v.value} ${unit}</title></rect>`
        + `<text x="${x + (bw - 8) / 2}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#475569">${esc(v.label)}</text>`
        + `<text x="${x + (bw - 8) / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${v.value}</text>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${w} ${height}" role="img" aria-label="Bar chart" class="chart">${bars}</svg>`;
}

/** Horizontal bar chart as inline SVG (for shares that read better sideways). */
function hbarChart(values: { label: string; value: number }[], unit: string): string {
  const w = 640;
  const rowH = 44;
  const h = values.length * rowH + 16;
  const max = Math.max(...values.map((v) => v.value));
  const rows = values
    .map((v, i) => {
      const bw = Math.max(2, Math.round((v.value / max) * 380));
      const y = 10 + i * rowH;
      return `<text x="0" y="${y + 16}" font-size="13" fill="#0f172a">${esc(v.label)}</text>`
        + `<rect x="210" y="${y}" width="${bw}" height="22" rx="3" fill="#0e7490"><title>${esc(v.label)}: ${v.value}${unit}</title></rect>`
        + `<text x="${214 + bw}" y="${y + 16}" font-size="12" font-weight="700" fill="#0f172a">${v.value}${unit}</text>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Horizontal bar chart" class="chart">${rows}</svg>`;
}

/** Line chart as inline SVG with labelled points. */
function lineChart(points: { label: string; value: number }[], unit: string, height = 220): string {
  const w = 640;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pad = span * 0.15;
  const lo = min - pad;
  const hi = max + pad;
  const xs = points.map((_, i) => 40 + (i * (w - 80)) / (points.length - 1));
  const ys = points.map((p) => height - 34 - ((p.value - lo) / (hi - lo)) * (height - 64));
  const path = points.map((_, i) => `${i === 0 ? 'M' : 'L'}${xs[i]!.toFixed(1)},${ys[i]!.toFixed(1)}`).join(' ');
  const dots = points
    .map((p, i) => `<circle cx="${xs[i]}" cy="${ys[i]}" r="4.5" fill="#0e7490"><title>${esc(p.label)}: ${p.value}${unit}</title></circle>`
      + `<text x="${xs[i]}" y="${(ys[i]! - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${p.value}</text>`
      + `<text x="${xs[i]}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#475569">${esc(p.label)}</text>`)
    .join('');
  return `<svg viewBox="0 0 ${w} ${height}" role="img" aria-label="Line chart" class="chart"><path d="${path}" fill="none" stroke="#0e7490" stroke-width="2.5"/>${dots}</svg>`;
}

// ---------------------------------------------------------------- styles

const CSS = `:root{--navy:#0f172a;--teal:#0e7490;--teal-dark:#155e75;--bg:#f8fafc;--card:#fff;--muted:#475569;--line:#e2e8f0;--accent:#f59e0b}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg);color:var(--navy);line-height:1.55}
a{color:var(--teal-dark)}
header.top{background:var(--navy);color:#fff;padding:14px 20px}
header.top .wrap{max-width:1024px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:baseline;justify-content:space-between}
header.top h1{margin:0;font-size:22px;letter-spacing:.2px}
header.top h1 span{color:var(--accent)}
header.top p{margin:0;color:#cbd5e1;font-size:13px}
nav.main{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:10}
nav.main .wrap{max-width:1024px;margin:0 auto;display:flex;flex-wrap:wrap;gap:2px;padding:6px 12px}
nav.main a{padding:8px 12px;border-radius:8px;text-decoration:none;color:var(--navy);font-weight:600;font-size:14px}
nav.main a:hover{background:#e0f2fe}
nav.main a.active{background:var(--teal);color:#fff}
main{max-width:1024px;margin:0 auto;padding:20px 16px 48px}
h2{font-size:24px;margin:6px 0 8px}
h3{font-size:18px;margin:22px 0 8px}
.lede{color:var(--muted);font-size:16px;max-width:72ch}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;margin:18px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px}
.card .k{font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.4px}
.card .v{font-size:26px;font-weight:800;margin:4px 0}
.card .n{font-size:13px;color:var(--muted)}
section.panel{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px;margin:18px 0}
.chart{width:100%;height:auto;display:block}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:9px 10px;border-bottom:1px solid var(--line);text-align:left}
th{background:#f1f5f9;cursor:pointer;user-select:none}
th.sorted-asc::after{content:" \\2191"}
th.sorted-desc::after{content:" \\2193"}
tr:hover td{background:#f8fafc}
input[type=search],select{padding:9px 12px;border:1px solid var(--line);border-radius:8px;font-size:14px;width:100%;max-width:320px}
.toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.tabs button{padding:8px 14px;border:1px solid var(--line);background:#fff;border-radius:999px;cursor:pointer;font-weight:600;font-size:14px}
.tabs button.active{background:var(--teal);color:#fff;border-color:var(--teal)}
.tabs button:hover{border-color:var(--teal)}
.note{font-size:13px;color:var(--muted)}
.kpi-strip{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.kpi-strip span{background:#ecfeff;border:1px solid #a5f3fc;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:600}
footer{border-top:1px solid var(--line);padding:18px 16px;text-align:center;color:var(--muted);font-size:13px}
.hidden{display:none!important}
@media (max-width:600px){header.top h1{font-size:19px}.card .v{font-size:22px}main{padding:14px 12px 40px}}
`;

// ---------------------------------------------------------------- client JS

const JS = `// Statistik Indonesia — all controls work offline, no network, no libraries.
(function () {
  'use strict';
  function on(id, ev, fn) { var el = document.getElementById(id); if (el) el.addEventListener(ev, fn); }

  // Sortable tables: click a <th data-sort> to sort its table numerically or alphabetically.
  document.querySelectorAll('table[data-sortable]').forEach(function (table) {
    var dir = 1;
    table.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var idx = Number(th.getAttribute('data-sort'));
        var tbody = table.querySelector('tbody');
        var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
        var numeric = rows.every(function (r) { return !isNaN(parseFloat(r.cells[idx].textContent.replace(/[^0-9.\\-]/g, ''))); });
        rows.sort(function (a, b) {
          var av = a.cells[idx].textContent.trim(), bv = b.cells[idx].textContent.trim();
          var cmp = numeric
            ? parseFloat(av.replace(/[^0-9.\\-]/g, '')) - parseFloat(bv.replace(/[^0-9.\\-]/g, ''))
            : av.localeCompare(bv);
          return cmp * dir;
        });
        rows.forEach(function (r) { tbody.appendChild(r); });
        table.querySelectorAll('th').forEach(function (h) { h.classList.remove('sorted-asc', 'sorted-desc'); });
        th.classList.add(dir === 1 ? 'sorted-asc' : 'sorted-desc');
        dir = -dir;
      });
    });
  });

  // Live search: filters rows of the table named in data-target.
  document.querySelectorAll('input[data-search]').forEach(function (input) {
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      var table = document.getElementById(input.getAttribute('data-search'));
      if (!table) return;
      var shown = 0;
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        var hit = tr.textContent.toLowerCase().indexOf(q) !== -1;
        tr.classList.toggle('hidden', !hit);
        if (hit) shown++;
      });
      var count = document.getElementById(input.getAttribute('data-search') + '-count');
      if (count) count.textContent = shown + ' of ' + table.querySelectorAll('tbody tr').length + ' rows shown';
    });
  });

  // Tabs: buttons with data-tab switch the panel with the matching data-panel.
  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    group.querySelectorAll('button[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        group.querySelectorAll('button[data-tab]').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var scope = group.getAttribute('data-tabs');
        document.querySelectorAll('[data-panel-group="' + scope + '"]').forEach(function (panel) {
          panel.classList.toggle('hidden', panel.getAttribute('data-panel') !== btn.getAttribute('data-tab'));
        });
      });
    });
  });

  // Select filter: options with data-show hide/show rows by a cell value.
  document.querySelectorAll('select[data-filter]').forEach(function (sel) {
    sel.addEventListener('change', function () {
      var table = document.getElementById(sel.getAttribute('data-filter'));
      if (!table) return;
      var col = Number(sel.getAttribute('data-col') || 0);
      var want = sel.value;
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        var cell = tr.cells[col] ? tr.cells[col].textContent.trim() : '';
        tr.classList.toggle('hidden', want !== 'all' && cell !== want);
      });
    });
  });

  // Unit toggle for the GDP-per-capita figure on the economy page.
  on('gdp-unit', 'change', function (e) {
    var usd = document.getElementById('gdp-pc-usd');
    var idr = document.getElementById('gdp-pc-idr');
    if (!usd || !idr) return;
    var showIdr = e.target.value === 'idr';
    usd.classList.toggle('hidden', showIdr);
    idr.classList.toggle('hidden', !showIdr);
  });
})();
`;

// ---------------------------------------------------------------- page shell

const NAV = [
  ['index.html', 'Overview'],
  ['population.html', 'Population'],
  ['economy.html', 'Economy'],
  ['employment.html', 'Employment'],
  ['health.html', 'Health'],
  ['education.html', 'Education'],
  ['regions.html', 'Regions'],
  ['method.html', 'Sources & method'],
];

function page(file: string, title: string, body: string): string {
  const nav = NAV.map(([href, label]) =>
    `<a href="${href}"${href === file ? ' class="active" aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — Statistik Indonesia</title>
<meta name="description" content="${esc(title)}: real national statistics for Indonesia, 2024–2025, from BPS, the World Bank, the IMF, UNDP and WHO.">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<header class="top"><div class="wrap"><h1>Statistik <span>Indonesia</span></h1><p>National statistics explorer · figures to ${DATA.anchorYear}–2025 · updated ${DATA.updated}</p></div></header>
<nav class="main" aria-label="Sections"><div class="wrap">${nav}</div></nav>
<main>
${body}
</main>
<footer>Statistik Indonesia — an independent statistics explorer. Figures from BPS — Statistics Indonesia, the World Bank, the IMF, UNDP and WHO; see <a href="method.html">Sources &amp; method</a>. All pages, charts and controls work offline from static files.</footer>
<script src="app.js"></script>
</body>
</html>
`;
}

function statCards(): string {
  return `<div class="grid">${DATA.overview.map((o) =>
    `<div class="card"><div class="k">${esc(o.label)}</div><div class="v">${esc(o.value)}</div><div class="n">${esc(o.note)}</div></div>`).join('')}</div>`;
}

// ---------------------------------------------------------------- pages

function overviewBody(): string {
  return `<h2>Indonesia at a glance</h2>
<p class="lede">Indonesia is the world's fourth most populous country and Southeast Asia's largest economy — an archipelago of more than 17,000 islands, 38 provinces and 283 million people. This explorer gathers the country's key statistics in one place: population, the economy, jobs, health, education and the regions, all from public official sources.</p>
<div class="kpi-strip"><span>Capital: Jakarta</span><span>Land area: 1,892,555 km²</span><span>Currency: rupiah (IDR)</span><span>Language: Indonesian</span><span>38 provinces</span></div>
${statCards()}
<section class="panel"><h3>Population growth, 2000–2025</h3>
<p class="note">Millions of people. The population grows about 0.8% a year; the 2025 figure is an estimate.</p>
${lineChart(DATA.population.series.map((s) => ({ label: String(s.year), value: s.pop })), 'm')}</section>
<section class="panel"><h3>Real GDP growth, 2020–2025</h3>
<p class="note">Annual % change. The 2020 contraction was the COVID-19 shock; growth has held near 5% since 2022.</p>
${barChart(DATA.economy.growth.map((g) => ({ label: String(g.year), value: g.pct })), '%')}</section>
<section class="panel"><h3>Explore the sections</h3>
<p><a href="population.html">Population</a> — age structure and growth · <a href="economy.html">Economy</a> — GDP, sectors, trade and inflation · <a href="employment.html">Employment</a> — jobs, unemployment and informality · <a href="health.html">Health</a> — life expectancy and mortality · <a href="education.html">Education</a> — enrolment, literacy and HDI · <a href="regions.html">Regions</a> — the provinces compared, searchable and sortable.</p></section>`;
}

function populationBody(): string {
  const rows = DATA.population.series.map((s) => `<tr><td>${s.year}</td><td>${s.pop.toFixed(1)}</td></tr>`).join('');
  const ageRows = DATA.population.age.map((a) => `<tr><td>${esc(a.group)}</td><td>${a.share.toFixed(1)}%</td></tr>`).join('');
  return `<h2>Population</h2>
<p class="lede">283.5 million people in 2024 (285.7 million estimated for 2025), growing about 0.8% a year. Indonesia is young — a median age near 30 — and increasingly urban: 58.8% of people live in towns and cities.</p>
<div class="grid">
<div class="card"><div class="k">Population 2024</div><div class="v">283.5m</div><div class="n">4th in the world, after India, China and the US</div></div>
<div class="card"><div class="k">Annual growth</div><div class="v">0.8%</div><div class="n">2024, World Bank</div></div>
<div class="card"><div class="k">Fertility rate</div><div class="v">2.1</div><div class="n">children per woman, 2024 — near replacement level</div></div>
<div class="card"><div class="k">Median age</div><div class="v">~30</div><div class="n">years</div></div>
<div class="card"><div class="k">Urban share</div><div class="v">58.8%</div><div class="n">of the population, 2024</div></div>
<div class="card"><div class="k">Density</div><div class="v">149/km²</div><div class="n">national average — Java is far denser</div></div>
</div>
<div class="tabs" data-tabs="popview">
<button data-tab="trend" class="active">Growth trend</button>
<button data-tab="age">Age structure</button>
</div>
<section class="panel" data-panel-group="popview" data-panel="trend"><h3>Population, 2000–2025 (millions)</h3>
${lineChart(DATA.population.series.map((s) => ({ label: String(s.year), value: s.pop })), 'm')}
<table data-sortable><thead><tr><th data-sort="0">Year</th><th data-sort="1">Population (millions)</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">Click a column heading to sort. Source: World Bank World Development Indicators.</p></section>
<section class="panel hidden" data-panel-group="popview" data-panel="age"><h3>Age structure, 2024 (% of population)</h3>
${hbarChart(DATA.population.age.map((a) => ({ label: a.group, value: a.share })), '%')}
<table data-sortable><thead><tr><th data-sort="0">Age group</th><th data-sort="1">Share</th></tr></thead><tbody>${ageRows}</tbody></table>
<p class="note">About two in three Indonesians are of working age (15–64). The share aged 65+ is 7.3% and rising.</p></section>`;
}

function economyBody(): string {
  const gdpRows = DATA.economy.gdpNominal.map((g) => `<tr><td>${g.year}</td><td>${g.usd}</td><td>${(DATA.economy.growth.find((x) => x.year === g.year)?.pct ?? 0).toFixed(2)}%</td></tr>`).join('');
  return `<h2>Economy &amp; GDP</h2>
<p class="lede">A US$1.40 trillion economy in 2024 — the world's 16th–17th largest — growing 5.03% in real terms. Household consumption is the engine: it makes up just over half of GDP.</p>
<div class="grid">
<div class="card"><div class="k">GDP (nominal) 2024</div><div class="v">US$1.40tn</div><div class="n">US$1.45tn in 2025 (IMF)</div></div>
<div class="card"><div class="k">GDP per capita</div><div class="v"><span id="gdp-pc-usd">US$4,925</span><span id="gdp-pc-idr" class="hidden">Rp 78.4m</span></div><div class="n">2024 · PPP: US$16,472</div></div>
<div class="card"><div class="k">Real growth 2024</div><div class="v">5.03%</div><div class="n">5.11% in 2025</div></div>
<div class="card"><div class="k">Inflation (CPI) 2024</div><div class="v">1.57%</div><div class="n">BPS, annual average</div></div>
<div class="card"><div class="k">Exports 2024</div><div class="v">US$265bn</div><div class="n">Imports US$235bn · surplus ~US$30bn</div></div>
<div class="card"><div class="k">Poverty rate</div><div class="v">8.25%</div><div class="n">Sep 2025, national line (BPS)</div></div>
</div>
<div class="toolbar"><label for="gdp-unit">GDP per capita in:</label>
<select id="gdp-unit"><option value="usd">US dollars</option><option value="idr">Rupiah</option></select>
<span class="note">Switching the unit above changes the GDP-per-capita card.</span></div>
<section class="panel"><h3>Nominal GDP, 2020–2025 (US$ billion)</h3>
${barChart(DATA.economy.gdpNominal.map((g) => ({ label: String(g.year), value: g.usd })), 'US$bn')}
<table data-sortable><thead><tr><th data-sort="0">Year</th><th data-sort="1">GDP (US$bn)</th><th data-sort="2">Real growth</th></tr></thead><tbody>${gdpRows}</tbody></table></section>
<section class="panel"><h3>What the economy is made of — GDP by sector, 2024</h3>
${hbarChart(DATA.economy.sectors.map((s) => ({ label: s.name, value: s.share })), '%')}
<p class="note">Within industry: manufacturing 18.7%, construction 10.5%, mining &amp; quarrying 8.5%, electricity, gas &amp; water 1.3% of GDP.</p></section>
<section class="panel"><h3>Inflation (CPI), 2020–2025</h3>
${lineChart(DATA.economy.inflation.map((i) => ({ label: String(i.year), value: i.pct })), '%')}
<p class="note">Inflation spiked to 5.51% in 2022 on global energy prices, then fell back to 1.57% in 2024. Sources: BPS, IMF World Economic Outlook.</p></section>`;
}

function employmentBody(): string {
  const rows = DATA.employment.unemployment.map((u) => `<tr><td>${u.year}</td><td>${u.pct.toFixed(2)}%</td></tr>`).join('');
  const sectorRows = DATA.employment.bySector.map((s) => `<tr><td>${esc(s.sector)}</td><td>${s.share.toFixed(1)}%</td><td>${s.workers.toFixed(1)}</td></tr>`).join('');
  return `<h2>Employment</h2>
<p class="lede">A labour force of about 149 million people; 142.2 million were working in February 2024. Unemployment has fallen below its pre-pandemic level, but most jobs are still informal — and youth unemployment is nearly three times the headline rate.</p>
<div class="grid">
<div class="card"><div class="k">Labour force</div><div class="v">149.0m</div><div class="n">people, 2024</div></div>
<div class="card"><div class="k">Employed</div><div class="v">142.2m</div><div class="n">February 2024 (BPS)</div></div>
<div class="card"><div class="k">Unemployment</div><div class="v">4.9%</div><div class="n">2024 · 4.82% in Feb 2024</div></div>
<div class="card"><div class="k">Youth unemployment (15–24)</div><div class="v">13.1%</div><div class="n">2024</div></div>
<div class="card"><div class="k">Informal workers</div><div class="v">59.2%</div><div class="n">of all workers, Feb 2024</div></div>
</div>
<section class="panel"><h3>Unemployment rate, 2020–2024</h3>
${lineChart(DATA.employment.unemployment.map((u) => ({ label: String(u.year), value: u.pct })), '%')}
<table data-sortable><thead><tr><th data-sort="0">Year</th><th data-sort="1">Unemployment</th></tr></thead><tbody>${rows}</tbody></table></section>
<section class="panel"><h3>Where people work</h3>
<div class="toolbar"><label for="sector-filter">Show sector:</label>
<select id="sector-filter" data-filter="sector-table" data-col="0"><option value="all">All sectors</option><option>Services</option><option>Agriculture</option><option>Industry</option></select></div>
${hbarChart(DATA.employment.bySector.map((s) => ({ label: s.sector, value: s.share })), '%')}
<table id="sector-table" data-sortable><thead><tr><th data-sort="0">Sector</th><th data-sort="1">Share of jobs</th><th data-sort="2">Workers (millions)</th></tr></thead><tbody>${sectorRows}</tbody></table>
<p class="note">Use the dropdown to filter the table to one sector, or click a heading to sort. Source: BPS labour force survey (Sakernas).</p></section>`;
}

function healthBody(): string {
  return `<h2>Health</h2>
<p class="lede">Life expectancy at birth is 71.3 years (2024) — 73.4 for women, 69.2 for men. Child mortality has fallen sharply over the past two decades, but stunting still affects about one child in five under five, and there are only 0.5 doctors per 1,000 people.</p>
<div class="grid">
<div class="card"><div class="k">Life expectancy</div><div class="v">71.3 yrs</div><div class="n">2024 · women 73.4, men 69.2</div></div>
<div class="card"><div class="k">Infant mortality</div><div class="v">15.2</div><div class="n">per 1,000 live births, 2024</div></div>
<div class="card"><div class="k">Under-5 mortality</div><div class="v">17.7</div><div class="n">per 1,000 live births, 2024</div></div>
<div class="card"><div class="k">Maternal mortality</div><div class="v">140</div><div class="n">per 100,000 live births, 2023</div></div>
<div class="card"><div class="k">Physicians</div><div class="v">0.5</div><div class="n">per 1,000 people, 2023 (nurses &amp; midwives 3.2)</div></div>
<div class="card"><div class="k">Health spending</div><div class="v">2.7%</div><div class="n">of GDP, 2023</div></div>
<div class="card"><div class="k">Stunting (under 5)</div><div class="v">22%</div><div class="n">2023</div></div>
<div class="card"><div class="k">Electricity access</div><div class="v">99.9%</div><div class="n">of the population, 2024</div></div>
</div>
<div class="tabs" data-tabs="healthview">
<button data-tab="outcomes" class="active">Outcomes</button>
<button data-tab="system">Health system</button>
</div>
<section class="panel" data-panel-group="healthview" data-panel="outcomes"><h3>Outcomes at a glance</h3>
<table data-sortable><thead><tr><th data-sort="0">Indicator</th><th data-sort="1">Value</th><th data-sort="2">Year</th></tr></thead><tbody>
<tr><td>Life expectancy at birth</td><td>71.3 years</td><td>2024</td></tr>
<tr><td>Life expectancy, women</td><td>73.4 years</td><td>2024</td></tr>
<tr><td>Life expectancy, men</td><td>69.2 years</td><td>2024</td></tr>
<tr><td>Infant mortality rate</td><td>15.2 per 1,000</td><td>2024</td></tr>
<tr><td>Under-5 mortality rate</td><td>17.7 per 1,000</td><td>2024</td></tr>
<tr><td>Maternal mortality ratio</td><td>140 per 100,000</td><td>2023</td></tr>
<tr><td>Stunting, children under 5</td><td>22%</td><td>2023</td></tr>
</tbody></table></section>
<section class="panel hidden" data-panel-group="healthview" data-panel="system"><h3>Health system</h3>
<table data-sortable><thead><tr><th data-sort="0">Indicator</th><th data-sort="1">Value</th><th data-sort="2">Year</th></tr></thead><tbody>
<tr><td>Physicians</td><td>0.5 per 1,000 people</td><td>2023</td></tr>
<tr><td>Nurses &amp; midwives</td><td>3.2 per 1,000 people</td><td>2023</td></tr>
<tr><td>Health expenditure</td><td>2.7% of GDP</td><td>2023</td></tr>
<tr><td>Access to safe water</td><td>89.0% of population</td><td>2024</td></tr>
<tr><td>Access to electricity</td><td>99.9% of population</td><td>2024</td></tr>
</tbody></table>
<p class="note">Indonesia runs JKN, one of the world's largest single-payer health insurance schemes, covering roughly 90% of the population. Sources: World Bank WDI, WHO.</p></section>`;
}

function educationBody(): string {
  const rows = DATA.education.enrolment.map((e) => `<tr><td>${esc(e.level)}</td><td>${e.pct.toFixed(1)}%</td></tr>`).join('');
  return `<h2>Education</h2>
<p class="lede">Schooling is near-universal at primary level and almost nine in ten young people finish upper secondary. The bottleneck is higher education: 44.9% enrol in tertiary study, and the average adult has 8.77 years of schooling.</p>
<div class="grid">
<div class="card"><div class="k">Adult literacy</div><div class="v">96.0%</div><div class="n">age 15+, 2020</div></div>
<div class="card"><div class="k">Primary enrolment</div><div class="v">100.0%</div><div class="n">gross, 2024</div></div>
<div class="card"><div class="k">Secondary enrolment</div><div class="v">98.8%</div><div class="n">gross, 2024</div></div>
<div class="card"><div class="k">Tertiary enrolment</div><div class="v">44.9%</div><div class="n">gross, 2023</div></div>
<div class="card"><div class="k">Mean years of schooling</div><div class="v">8.77</div><div class="n">years, 2023 (BPS)</div></div>
<div class="card"><div class="k">Expected years of schooling</div><div class="v">13.98</div><div class="n">years, 2023 (BPS)</div></div>
<div class="card"><div class="k">Human Development Index</div><div class="v">0.749</div><div class="n">2023, high (UNDP)</div></div>
<div class="card"><div class="k">Education spending</div><div class="v">1.3%</div><div class="n">of GDP, 2023 (World Bank)</div></div>
</div>
<section class="panel"><h3>Gross enrolment by level</h3>
${hbarChart(DATA.education.enrolment.map((e) => ({ label: e.level, value: e.pct })), '%')}
<table data-sortable><thead><tr><th data-sort="0">Level</th><th data-sort="1">Gross enrolment</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">Gross enrolment can exceed 100% when pupils outside the official age band are enrolled. Indonesia has a 12-year compulsory education system (6 primary + 3 junior secondary + 3 senior secondary). Sources: UNESCO / World Bank, BPS.</p></section>`;
}

function regionsBody(): string {
  const rows = DATA.provinces
    .map((p) => {
      const share = ((p.pop / DATA.population.total2024) * 100).toFixed(1);
      return `<tr><td>${esc(p.name)}</td><td>${esc(p.capital)}</td><td>${p.pop.toFixed(2)}</td><td>${share}%</td><td>${p.gdpPc.toLocaleString('en-US')}</td></tr>`;
    })
    .join('');
  return `<h2>Regions — the provinces compared</h2>
<p class="lede">Java holds well over half of all Indonesians on less than 7% of the land. Jakarta's GDP per capita is roughly five times the national average; the eastern provinces are the poorest. Search, sort and compare the 15 largest provinces below (figures are 2024; GDP per capita is an approximate US$ conversion).</p>
<div class="toolbar"><input type="search" id="prov-search" data-search="prov-table" placeholder="Search a province or capital…" aria-label="Search provinces">
<span class="note" id="prov-table-count">${DATA.provinces.length} of ${DATA.provinces.length} rows shown</span></div>
<section class="panel"><h3>Provinces by population</h3>
${hbarChart(
  [...DATA.provinces].sort((a, b) => b.pop - a.pop).slice(0, 8).map((p) => ({ label: p.name, value: p.pop })),
  'm',
)}
<table id="prov-table" data-sortable><thead><tr><th data-sort="0">Province</th><th data-sort="1">Capital</th><th data-sort="2">Population (millions)</th><th data-sort="3">Share of Indonesia</th><th data-sort="4">GDP per capita (US$)</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">Click any column heading to sort — try GDP per capita to see the gap between Jakarta and the rest. Population: BPS mid-year estimates 2024; GDP per capita: BPS regional accounts, converted at the 2024 average rupiah rate, rounded.</p></section>
<section class="panel"><h3>Three things the table shows</h3>
<p><strong>1. Java dominates.</strong> West, East and Central Java alone hold about 130 million people — 46% of the country.</p>
<p><strong>2. Wealth is concentrated.</strong> Jakarta (US$21,000 per person) and resource-rich East Kalimantan (US$13,500) sit far above the national US$4,925.</p>
<p><strong>3. The east lags.</strong> East Nusa Tenggara, at about US$1,900 per person, is the poorest of the large provinces listed here.</p></section>`;
}

function methodBody(): string {
  return `<h2>Sources &amp; method</h2>
<p class="lede">Every figure on this site comes from a public official or international source, and the year of each figure is shown next to it. Nothing here is estimated by this site except where it says so.</p>
<section class="panel"><h3>Sources</h3>
<table><thead><tr><th>Source</th><th>What it supplied</th></tr></thead><tbody>
<tr><td>BPS — Statistics Indonesia (bps.go.id)</td><td>Population by province, GDP growth and inflation, labour force and unemployment (Sakernas), poverty rate, mean and expected years of schooling.</td></tr>
<tr><td>World Bank — World Development Indicators</td><td>Population totals and growth, GDP and GDP per capita (nominal and PPP), life expectancy, infant and under-5 mortality, enrolment, literacy, health spending, physicians, water and electricity access.</td></tr>
<tr><td>IMF — World Economic Outlook</td><td>GDP and GDP per capita for 2025, real GDP growth 2025.</td></tr>
<tr><td>UNDP — Human Development Report 2023/24</td><td>Human Development Index 0.749 (2023).</td></tr>
<tr><td>WHO</td><td>Maternal mortality ratio, stunting prevalence.</td></tr>
</tbody></table></section>
<section class="panel"><h3>Method notes</h3>
<p><strong>Anchor year.</strong> Most figures are for 2024, the latest year with complete data at the time of writing (26 November 2026); 2025 figures are labelled as estimates where they are.</p>
<p><strong>Life expectancy.</strong> The World Bank figure (71.3 years) is used throughout; BPS publishes a higher figure (about 73–74 years) from a different estimation method, which is why other Indonesian sources may disagree.</p>
<p><strong>Unemployment.</strong> BPS reports two measures: the World Bank/ILO-modelled rate (4.9% for 2024) and the survey rate (4.82% in February 2024). Both are shown and labelled.</p>
<p><strong>Provincial GDP per capita.</strong> Converted from BPS regional accounts in rupiah at the 2024 average exchange rate and rounded to the nearest US$100; treat as approximate.</p>
<p><strong>How this site is built.</strong> The program <code>main.ts</code> (Node 22, standard library only) generates every page in <code>app/</code> from the data table and templates embedded in it — run <code>node main.ts</code> twice and the output is byte-identical. Charts are inline SVG drawn from the same data, so they can never disagree with the tables. No network request is made at build time or at run time.</p></section>
<section class="panel"><h3>Download the data</h3>
<p>The full data table behind every page is in <a href="data.json">data.json</a> — open it, copy it, check it against the sources above.</p></section>`;
}

// ---------------------------------------------------------------- generate + verify

function generate(): Map<string, string> {
  const files = new Map<string, string>();
  files.set('styles.css', CSS);
  files.set('app.js', JS);
  files.set('data.json', JSON.stringify(DATA, null, 2) + '\n');
  files.set('index.html', page('index.html', 'Overview', overviewBody()));
  files.set('population.html', page('population.html', 'Population', populationBody()));
  files.set('economy.html', page('economy.html', 'Economy & GDP', economyBody()));
  files.set('employment.html', page('employment.html', 'Employment', employmentBody()));
  files.set('health.html', page('health.html', 'Health', healthBody()));
  files.set('education.html', page('education.html', 'Education', educationBody()));
  files.set('regions.html', page('regions.html', 'Regions', regionsBody()));
  files.set('method.html', page('method.html', 'Sources & method', methodBody()));
  return files;
}

function verify(files: Map<string, string>): void {
  // Data consistency: age shares sum to 100, sector shares sum to 100,
  // employment sector shares sum to 100, province populations sum below total.
  const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
  const ageSum = sum(DATA.population.age.map((a) => a.share));
  if (Math.abs(ageSum - 100) > 0.01) throw new Error(`age shares sum to ${ageSum}, not 100`);
  const secSum = sum(DATA.economy.sectors.map((s) => s.share));
  if (Math.abs(secSum - 100) > 0.01) throw new Error(`GDP sector shares sum to ${secSum}, not 100`);
  const empSum = sum(DATA.employment.bySector.map((s) => s.share));
  if (Math.abs(empSum - 100) > 0.01) throw new Error(`employment sector shares sum to ${empSum}, not 100`);
  const provSum = sum(DATA.provinces.map((p) => p.pop));
  if (provSum >= DATA.population.total2024) throw new Error(`province populations sum to ${provSum}, over the national total`);
  // Every internal href in every page must resolve to a generated file.
  for (const [name, html] of files) {
    if (!name.endsWith('.html')) continue;
    for (const m of html.matchAll(/href="([^"]+)"/g)) {
      const href = m[1]!;
      if (href.startsWith('http') || href.startsWith('#')) continue;
      if (!files.has(href)) throw new Error(`${name}: link to missing file ${href}`);
    }
    for (const m of html.matchAll(/src="([^"]+)"/g)) {
      const src = m[1]!;
      if (!files.has(src)) throw new Error(`${name}: script src missing ${src}`);
    }
    if (!html.includes('styles.css') || !html.includes('app.js')) throw new Error(`${name}: missing stylesheet or script`);
  }
  // Re-read every written file and compare bytes.
  for (const [name, content] of files) {
    const back = readFileSync(join(APP_DIR, name), 'utf8');
    if (back !== content) throw new Error(`verify: ${name} changed after writing`);
  }
}

function main(): void {
  mkdirSync(APP_DIR, { recursive: true });
  const files = generate();
  for (const [name, content] of files) writeFileSync(join(APP_DIR, name), content, 'utf8');
  verify(files);
  console.log(`generated ${files.size} files in app/`);
  for (const name of [...files.keys()].sort()) console.log(`  app/${name}`);
  // The dossier describes the freshly generated site, so when the output
  // goes to MAKEFUN_OUTPUT_DIR the screenshots are staged beside it first.
  const shotsDir = join(ROOT, 'screenshots');
  const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((f) => !f.startsWith('.')) : [];
  if (shots.length > 0) {
    if (DEST !== ROOT) {
      const destShots = join(DEST, 'screenshots');
      mkdirSync(destShots, { recursive: true });
      for (const f of shots) copyFileSync(join(shotsDir, f), join(destShots, f));
    }
    const dossier = buildDossier(DEST, { text_max_bytes: 65536 });
    writeFileSync(join(DEST, 'dossier.json'), dossier);
    console.log(`dossier.json written (${dossier.length} bytes, ${shots.length} screenshots)`);
  } else {
    console.log('no screenshots yet — dossier.json skipped (take screenshots, then run node main.ts again)');
  }
  // Also lay the site flat at the output root, so a reader serving the
  // output directory finds index.html directly.
  if (DEST !== ROOT) {
    for (const [name, content] of files) writeFileSync(join(DEST, name), content, 'utf8');
  }
  console.log('verify: OK — data sums, links and re-reads all pass');
}

main();
