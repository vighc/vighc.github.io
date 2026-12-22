document.documentElement.classList.add('js');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
$('#yr').textContent = new Date().getFullYear();

/* ---------- theme ---------- */
const root = document.documentElement;
try { if (localStorage.getItem('theme') === 'light') root.classList.add('light'); } catch {}
function toggleTheme() {
  root.classList.toggle('light');
  try { localStorage.setItem('theme', root.classList.contains('light') ? 'light' : 'dark'); } catch {}
}
$('#theme').onclick = toggleTheme;

/* ---------- shared panel renderer ---------- */
function panel(el, [h, p, l]) {
  el.innerHTML = `<h3>${h}</h3><p style="color:var(--mut)">${p}</p><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
  el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap');
}

/* ---------- SQL console ---------- */
const out = $('#out'), qIn = $('#q'), form = $('#prompt');
const KW = new Set('SELECT FROM WHERE AND LIKE NOT ORDER BY ASC DESC LIMIT SHOW TABLES DESCRIBE COUNT HELP CLEAR'.split(' '));
const hl = s => esc(s).replace(/('[^']*'?|`[^`]*`?)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]+)\b/g,
  (m, str, num, w) => str ? `<span class="s">${m}</span>` : num ? `<span class="f">${m}</span>` : KW.has(w.toUpperCase()) ? `<span class="k">${m}</span>` : m);

function tableHTML(r) {
  // 3+ columns get class "stack": on phones each row renders as a "column: value" record (see CSS)
  return `<div class="res"><table${r.cols.length >= 3 ? ' class="stack"' : ''}><thead><tr>${r.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${
    r.rows.map(row => `<tr>${row.map((c, i) => `<td data-label="${esc(r.cols[i])}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function newEntry() {
  const e = document.createElement('div');
  e.className = 'entry'; e.innerHTML = '<pre class="qline"></pre>';
  out.append(e); return e;
}
function exec(q, e = newEntry()) {
  $('.qline', e).innerHTML = hl(q);
  const t0 = performance.now();
  try {
    const r = SQL.run(q);
    if (!r) { e.remove(); return; }
    if (r.clear) { e.remove(); clearHistoryEntries(); return; }
    const ms = (performance.now() - t0).toFixed(2);
    e.insertAdjacentHTML('beforeend', r.msg ? `<pre class="msg">${esc(r.msg)}</pre>`
      : tableHTML(r) + `<p class="meta">${r.rows.length} row${r.rows.length === 1 ? '' : 's'} · ${ms} ms · 0 bytes billed</p>`);
  } catch (err) {
    e.insertAdjacentHTML('beforeend', `<p class="err">✗ ${esc(err.message)}</p>`);
  }
  out.scrollTop = out.scrollHeight;
}

// intro: type the query, then really run it
const INTRO = "SELECT name, role, experience_years, certifications\nFROM   `portfolio.people.engineers`\nWHERE  skills LIKE '%BigQuery%'\n  AND  cloud = 'GCP'\nLIMIT  1;";
const introEntry = newEntry();
// CLEAR keeps the intro query and its result; only later queries are removed
function clearHistoryEntries() { $$('.entry', out).forEach(x => { if (x !== introEntry) x.remove(); }); out.scrollTop = 0; }
let introDone = false, introTimer;
function finishIntro() {
  if (introDone) return;
  introDone = true; clearTimeout(introTimer); exec(INTRO, introEntry);
}
if (RM) finishIntro();
else {
  let i = 0;
  (function type() {
    $('.qline', introEntry).innerHTML = hl(INTRO.slice(0, i)) + '<span class="caret"></span>';
    if (i++ < INTRO.length) introTimer = setTimeout(type, 20); else finishIntro();
  })();
}

const hist = []; let hi = 0;
form.addEventListener('submit', e => {
  e.preventDefault(); finishIntro();
  const q = qIn.value.trim(); if (!q) return;
  if (hist[hist.length - 1] !== q) hist.push(q);
  hi = hist.length; qIn.value = ''; exec(q);
});
qIn.addEventListener('focus', finishIntro);
qIn.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp' && hist.length) { e.preventDefault(); hi = Math.max(0, hi - 1); qIn.value = hist[hi]; }
  else if (e.key === 'ArrowDown' && hist.length) { e.preventDefault(); hi = Math.min(hist.length, hi + 1); qIn.value = hist[hi] || ''; }
  else if (e.key === 'Escape') qIn.blur();
});

const PRESETS = [
  ['SHOW TABLES', 'SHOW TABLES;'],
  ['impact', "SELECT metric, value FROM impact WHERE context = 'Albertsons';"],
  ['experience', 'SELECT company, role, start, end FROM experience;'],
  ['projects', 'SELECT name, summary FROM projects;'],
  ['GenAI stack', "SELECT tool FROM stack WHERE category = 'GenAI';"],
  ['certs', 'SELECT * FROM certifications;'],
  ['HELP', 'HELP']
];
$('#presets').innerHTML = PRESETS.map(([l], i) => `<button type="button" data-i="${i}">${l}</button>`).join('')
  + '<button type="button" class="clear" id="clearOut" title="Clear console (Ctrl+L)">CLEAR</button>';
function clearConsole() { finishIntro(); clearHistoryEntries(); qIn.value = ''; qIn.focus({ preventScroll: true }); }
qIn.addEventListener('keydown', e => { if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); clearConsole(); } });
let presetTyping = false;
$('#presets').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || presetTyping) return;
  if (b.id === 'clearOut') { clearConsole(); return; }
  finishIntro(); presetTyping = true;
  const q = PRESETS[b.dataset.i][1];
  for (let i = 1; i <= q.length; i++) { qIn.value = q.slice(0, i); if (!RM) await new Promise(r => setTimeout(r, 9)); }
  presetTyping = false; form.requestSubmit();
});

/* ---------- metrics counters ---------- */
$$('.metrics div').forEach((d, i) => d.style.setProperty('--i', i));
const countIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; countIO.unobserve(e.target);
  const el = e.target, end = +el.dataset.n, d = +el.dataset.d || 0, t0 = performance.now();
  const fmt = v => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  if (RM) { el.textContent = fmt(end) + el.dataset.s; return; }
  const step = now => {
    const p = Math.min((now - t0) / 1200, 1);
    el.textContent = fmt(end * (1 - Math.pow(1 - p, 3))) + (p === 1 ? el.dataset.s : '');
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}), { threshold: .4 });
$$('.metrics [data-n]').forEach(e => countIO.observe(e));

/* ---------- pipeline ---------- */
const stages = {
  ingest: ['Ingest', 'Batch and streaming sources into the lake/warehouse.', ['Real-time Salesforce sync via streaming pipelines', '500+ monthly ingestion workflows automated with Airflow, Python and Cloud Functions (−40% manual work)', 'Pub/Sub, Kafka, GCS, Cloud Functions, event-driven pipelines', 'Oracle → GCP migration at TCS (−20% infra cost)']],
  process: ['Process', 'Transformations at scale with Spark and SQL.', ['Spark ETL on <strong>10+ TB/day</strong> with quality checks and lineage', 'PySpark on Dataproc for British Telecom (−30% runtime)', 'Complex BigQuery SQL refactors with 99% reporting accuracy', 'Python, Dataflow, dbt']],
  store: ['Model & Store', 'Conceptual, logical and physical models built for performance and cost.', ['Merch360 on BigQuery: Raw → Curated → Cost Attribution → Gold', 'OLAP/OLTP, relational and NoSQL schema design', 'Partitioning and schema tuning to control cloud cost', 'BigQuery, Bigtable, Snowflake']],
  orch: ['Orchestrate', 'Reliable, observable, and self-healing workflows.', ['Apache Airflow (Cloud Composer) with production troubleshooting', 'Automated data quality gates that block failed loads (single version of truth)', 'CI/CD via GitHub Actions and GitLab (−30% deployment errors)', 'Incident resolution time −35% through monitoring and RCA']],
  serve: ['Serve', 'Governed datasets and AI that turn data into decisions.', ['Power BI, Looker and Tableau for 100+ stakeholders (99.5% SLA)', '4-week ML sales and margin forecasts with margin-at-risk alerts', '<strong>Store Intelligence</strong>: LangGraph agent on GKE, RAG over BigQuery Graph and Confluence, Portkey, LangSmith', 'Metric investigation cut from days to minutes']]
};
const RUNLOG = {
  ingest: 'Pub/Sub · GCS · Cloud Functions: sources landed',
  process: 'Spark on Dataproc · Python · SQL: transformed',
  store: 'BigQuery: Raw → Curated → Cost Attribution → Gold',
  orch: 'Airflow (Composer): data quality + reconciliation passed',
  serve: 'Power BI · Looker · Tableau: reports refreshed'
};
const nodes = $$('.node'), edges = $$('.edge'), runlog = $('#runlog'), runBtn = $('#runBtn');
function selectStage(n) {
  nodes.forEach(x => { x.classList.toggle('active', x === n); x.setAttribute('aria-selected', x === n); x.tabIndex = x === n ? 0 : -1; });
  panel($('#flowPanel'), stages[n.dataset.k]);
}
nodes.forEach(n => n.addEventListener('click', () => selectStage(n)));
selectStage(nodes[0]);

const clock = () => new Date().toLocaleTimeString('en-GB');
function logLine(html, cls = '') {
  const p = document.createElement('p');
  p.className = cls; p.innerHTML = `<time>${clock()}</time>${html}`;
  runlog.append(p); runlog.scrollTop = runlog.scrollHeight; return p;
}
function packet(edge) {
  const p = $('.pkt', edge);
  if (RM || !p.animate) return Promise.resolve();
  // packets travel down when the stages are stacked (phones), across otherwise
  const axis = getComputedStyle($('#flow')).flexDirection === 'column' ? 'top' : 'left';
  const anim = p.animate([
    { [axis]: '0%', opacity: 0, transform: 'translate(-50%,-50%) scale(.5)' },
    { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .15 },
    { [axis]: '100%', opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }
  ], { duration: 520, easing: 'cubic-bezier(.65,0,.35,1)' });
  // never let a paused timeline (background tab) stall the run
  return Promise.race([anim.finished.catch(() => {}), new Promise(r => setTimeout(r, 600))]);
}
let running = false;
async function runPipeline() {
  if (running) return;
  running = true; runBtn.disabled = true; runBtn.textContent = '● Running…';
  runlog.innerHTML = ''; runlog.classList.add('show');
  nodes.forEach(n => n.classList.remove('done', 'fail', 'running'));
  edges.forEach(e => e.classList.remove('done', 'flowing'));
  const bad = $('#badRecord').checked;
  logLine(`<b>run</b>pipeline triggered${bad ? ' with 1 bad record injected' : ''}`, 'dim');
  let ok = true;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i], k = n.dataset.k;
    selectStage(n); n.classList.add('running');
    const line = logLine(`<b>${k}</b>running…`);
    await sleep(650);
    n.classList.remove('running');
    if (bad && k === 'orch') {
      n.classList.add('fail'); line.className = 'bad';
      line.innerHTML = `<time>${clock()}</time><b>${k}</b>data quality gate failed: cross-source reconciliation mismatch. Load blocked ✗`;
      ok = false; break;
    }
    n.classList.add('done'); line.className = 'ok';
    line.innerHTML = `<time>${clock()}</time><b>${k}</b>${RUNLOG[k]} ✓`;
    if (i < edges.length) {
      edges[i].classList.add('flowing'); await packet(edges[i]);
      edges[i].classList.replace('flowing', 'done');
    }
  }
  logLine(ok ? '<b>done</b>run succeeded, gold tables ready' : '<b>stopped</b>bad data never reached the reports: single version of truth kept', ok ? 'ok' : 'bad');
  running = false; runBtn.disabled = false; runBtn.textContent = '▶ Run again';
}
runBtn.addEventListener('click', runPipeline);
// run once automatically the first time the section is in view
const autoIO = new IntersectionObserver(es => {
  if (es[0].isIntersecting) { autoIO.disconnect(); if (!RM) setTimeout(runPipeline, 500); }
}, { threshold: .6 });
autoIO.observe($('#flow'));

/* ---------- warehouse lineage ---------- */
const layers = {
  raw: ['Raw', 'Source data landed unchanged for traceability.', ['Sales, labor, warehouse, packaging, transportation, operational cost, invoice gains and shrink', 'Immutable, auditable, replayable']],
  cur: ['Curated', 'Cleaned, validated and conformed to a common grain.', ['Master data validation and cross-source reconciliation', 'Store × product × day grain', 'Quality checks block failed loads']],
  cost: ['Cost Attribution', 'Business logic allocating costs down to the product level.', ['Labor, warehouse, transport and packaging attributed per product', 'Foundation for product-level profitability']],
  gold: ['Gold', 'Reporting-ready tables powering Power BI and ML.', ['Enables pricing, promotion and shrink-reduction decisions', '4-week sales and margin forecasts with margin-at-risk alerts', 'Margin visibility next day instead of waiting for month close']]
};
const SRC = ['Sales', 'Labor', 'Warehouse', 'Packaging', 'Transportation', 'Operational cost', 'Invoice gains', 'Shrink'];
const LN = [
  ...SRC.map((label, i) => ({ id: 's' + i, label, t: 'src' })),
  { id: 'raw', label: 'Raw', t: 'layer' },
  { id: 'dq', label: 'Data quality gate', t: 'gate' },
  { id: 'cur', label: 'Curated', t: 'layer' },
  { id: 'cost', label: 'Cost Attribution', t: 'layer' },
  { id: 'gold', label: 'Gold', t: 'layer gold' },
  { id: 'bi', label: 'Power BI reports', t: 'out' },
  { id: 'ml', label: '4-week ML forecasts', t: 'out' },
  { id: 'alerts', label: 'Margin-at-risk alerts', t: 'out' }
];
// [x, y, w, h] per node: landscape for desktop, portrait for phones
const LAYOUTS = {
  wide: {
    viewBox: '0 -26 1000 356',
    labels: [['Sources', 10, -8], ['Merch360 on BigQuery', 200, -8], ['Consumers', 840, -8]],
    pos: {
      ...Object.fromEntries(SRC.map((_, i) => ['s' + i, [10, 20 + i * 38, 120, 26]])),
      raw: [200, 144, 100, 44], dq: [318, 154, 24, 24], cur: [360, 144, 100, 44], cost: [500, 144, 150, 44],
      gold: [700, 144, 80, 44], bi: [840, 80, 150, 36], ml: [840, 196, 150, 36], alerts: [840, 276, 150, 36]
    }
  },
  tall: {
    viewBox: '0 -24 360 620',
    labels: [['Sources', 10, -8], ['BigQuery', 10, 196], ['Consumers', 10, 480]],
    pos: {
      ...Object.fromEntries(SRC.map((_, i) => ['s' + i, [i < 4 ? 10 : 192, 8 + (i % 4) * 36, 158, 26]])),
      raw: [120, 172, 120, 40], dq: [168, 232, 24, 24], cur: [120, 276, 120, 40], cost: [95, 340, 170, 40],
      gold: [130, 404, 100, 40], bi: [10, 488, 160, 34], ml: [190, 488, 160, 34], alerts: [190, 556, 160, 34]
    }
  }
};
const LE = [...SRC.map((_, i) => ['s' + i, 'raw']), ['raw', 'dq'], ['dq', 'cur'], ['cur', 'cost'], ['cost', 'gold'], ['gold', 'bi'], ['gold', 'ml'], ['ml', 'alerts']];
const INFO = {
  ...layers,
  dq: ['Data quality gate', 'Automated checks before data is promoted.', ['Data quality monitoring, master data validation and cross-source reconciliation', 'Failed loads are blocked, keeping a single version of truth']],
  bi: ['Power BI reports', 'Where merchandising and finance read the numbers.', ['Metrics verified in Power BI Omni reports', 'Used to improve product pricing and promotions and to reduce shrinkage']],
  ml: ['4-week ML forecasts', 'Sales and margin forecasts built in BigQuery.', ['Margin visibility next day instead of waiting a month for close']],
  alerts: ['Margin-at-risk alerts', 'Raised from the forecasts.', ['Early warning on margin for the business teams']]
};
const byId = Object.fromEntries(LN.map(n => [n.id, n]));
const svg = $('#lin');
const tallMQ = matchMedia('(max-width: 640px)');
let tall = false;
function epath(a, b) {
  if (Math.abs(a.x - b.x) < 1) { const x = a.x + a.w / 2; return `M${x} ${a.y + a.h}L${x} ${b.y}`; }
  if (tall) {
    // portrait: sources feed a central spine, everything else flows top to bottom
    if (a.t === 'src') {
      const sx = a.x < b.x ? a.x + a.w : a.x, y = a.y + a.h / 2, cx = b.x + b.w / 2;
      return `M${sx} ${y}C${cx} ${y} ${cx} ${y} ${cx} ${b.y}`;
    }
    const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y, m = (y1 + y2) / 2;
    return `M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2}`;
  }
  const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, m = (x1 + x2) / 2;
  return `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`;
}
const nodeSVG = n => n.t === 'gate'
  ? `<g class="ln-n gate" data-id="${n.id}" tabindex="-1" role="button" aria-label="${n.label}"><polygon points="${n.x + 12},${n.y} ${n.x + 24},${n.y + 12} ${n.x + 12},${n.y + 24} ${n.x},${n.y + 12}"/>${
      tall ? `<text x="${n.x + 34}" y="${n.y + 16}" style="text-anchor:start">DQ gate</text>` : `<text x="${n.x + 12}" y="${n.y - 8}">DQ</text>`}</g>`
  : `<g class="ln-n ${n.t}" data-id="${n.id}" tabindex="-1" role="button" aria-label="${n.label}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8"/><text x="${n.x + n.w / 2}" y="${n.y + n.h / 2 + 4}">${n.label}</text></g>`;
function renderLineage() {
  tall = tallMQ.matches;
  const L = LAYOUTS[tall ? 'tall' : 'wide'];
  LN.forEach(n => { [n.x, n.y, n.w, n.h] = L.pos[n.id]; });
  svg.setAttribute('viewBox', L.viewBox);
  svg.innerHTML =
    L.labels.map(([t, x, y]) => `<text class="col-label" x="${x}" y="${y}">${t}</text>`).join('') +
    `<g>${LE.map(([a, b]) => `<path class="ln-e" data-a="${a}" data-b="${b}" d="${epath(byId[a], byId[b])}"/>`).join('')}</g>` +
    `<g>${LN.map(nodeSVG).join('')}</g>`;
}
renderLineage();

const ups = id => LE.filter(e => e[1] === id).map(e => e[0]);
const downs = id => LE.filter(e => e[0] === id).map(e => e[1]);
function walk(id, f, set = new Set()) { for (const n of f(id)) if (!set.has(n)) { set.add(n); walk(n, f, set); } return set; }
function trace(id) {
  const S = new Set([id, ...walk(id, ups), ...walk(id, downs)]);
  $$('.ln-n', svg).forEach(g => { g.classList.toggle('dim', !S.has(g.dataset.id)); g.classList.toggle('sel', g.dataset.id === id); });
  $$('.ln-e', svg).forEach(p => { const on = S.has(p.dataset.a) && S.has(p.dataset.b); p.classList.toggle('hi', on); p.classList.toggle('dim', !on); });
}
const lnInfo = id => INFO[id] || [byId[id].label, 'Source feed into Merch360.', ['Landed unchanged in Raw for traceability', 'Unified with the other sources at store × product × day grain']];
let selectedLn = 'raw';
function selectLn(id) {
  selectedLn = id; trace(id); panel($('#layerPanel'), lnInfo(id));
  $$('.ln-n', svg).forEach(g => g.setAttribute('tabindex', g.dataset.id === id ? 0 : -1));
  $$('.layer').forEach(b => { const on = b.dataset.k === id; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
}
svg.addEventListener('click', e => { const g = e.target.closest('.ln-n'); if (g) selectLn(g.dataset.id); });
svg.addEventListener('mouseover', e => { const g = e.target.closest('.ln-n'); if (g) trace(g.dataset.id); });
svg.addEventListener('mouseout', e => { const t = e.relatedTarget; if (!t || !t.closest || !t.closest('.ln-n')) trace(selectedLn); });
svg.addEventListener('keydown', e => {
  const g = e.target.closest('.ln-n'); if (!g) return;
  const id = g.dataset.id, n = byId[id]; let next;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectLn(id); return; }
  if (e.key === 'ArrowRight') next = downs(id)[0];
  else if (e.key === 'ArrowLeft') { const u = ups(id); next = u[Math.floor(u.length / 2)]; }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const col = LN.filter(m => Math.abs(m.x - n.x) < 1).sort((a, b) => a.y - b.y);
    next = (col[col.indexOf(n) + (e.key === 'ArrowDown' ? 1 : -1)] || {}).id;
  }
  if (next) { e.preventDefault(); selectLn(next); svg.querySelector(`[data-id="${next}"]`).focus(); }
});
$$('.layer').forEach(b => b.addEventListener('click', () => selectLn(b.dataset.k)));
selectLn('raw');
// switch graph layout when crossing the phone breakpoint (rotation, resize), keeping the selection
tallMQ.addEventListener('change', () => { renderLineage(); selectLn(selectedLn); });

/* ---------- Store Intelligence agent demo ----------
   Architecture and capabilities are from the resume. The example questions,
   answers and trace timings are illustrative, and labelled as such on the page. */
const AG = {
  ui: ['React UI', 'chat front end'],
  agent: ['LangGraph agent', 'on GKE'],
  graph: ['BigQuery Graph', 'multi-hop context'],
  confluence: ['Confluence', 'RAG'],
  web: ['Web signals', 'closures · holidays · equipment · demand'],
  whatif: ['What-if', 'simulation'],
  llm: ['Portkey → LLM', 'gateway'],
  eval: ['Eval harness', 'validates output']
};
const AG_ROWS = [['ui'], ['agent'], ['graph', 'confluence', 'web', 'whatif'], ['llm'], ['eval']];
const SCENARIOS = [
  {
    q: 'Why did margin drop at this store last week?',
    tools: ['graph', 'confluence', 'web'],
    steps: [
      ['agent', 'plan', 'Planning: root-cause question → graph, docs and web signals', 180],
      ['agent', 'tool gate', 'Tool gating: bq_graph · confluence_rag · web_signals allowed', 20],
      ['graph', 'bq_graph', 'BigQuery Graph: store → equipment → category → cost drivers', 640],
      ['confluence', 'confluence', 'Confluence RAG: margin and shrink definitions', 410],
      ['web', 'web_signals', 'Web signals: closures · holidays · equipment failures · demand', 520],
      ['llm', 'llm', 'Portkey → LLM: grounded explanation from the evidence', 1450],
      ['eval', 'eval', 'Evaluation harness: answer checked against the data', 260]
    ],
    a: 'Margin fell mainly because shrink rose in the frozen category. An equipment-failure signal for the store lines up with the spike in loss, while labor and transportation costs stayed flat.',
    src: ['BigQuery Graph · store → equipment', 'Web signal · equipment failure', 'Confluence · shrink definition']
  },
  {
    q: 'Why are sales down across the region this week?',
    tools: ['graph', 'confluence', 'web'],
    steps: [
      ['agent', 'plan', 'Planning: regional sales change → graph and web signals', 170],
      ['agent', 'tool gate', 'Tool gating: bq_graph · web_signals · confluence_rag allowed', 20],
      ['graph', 'bq_graph', 'BigQuery Graph: region → stores → products', 580],
      ['web', 'web_signals', 'Web signals: store closures, holiday calendar, demand trend', 610],
      ['confluence', 'confluence', 'Confluence RAG: sales metric definition', 380],
      ['llm', 'llm', 'Portkey → LLM: grounded explanation from the evidence', 1380],
      ['eval', 'eval', 'Evaluation harness: answer checked against the data', 240]
    ],
    a: 'Most of the dip comes from two temporary store closures and a public holiday during the week. The underlying demand trend is steady, so nothing beyond the closures needs action.',
    src: ['Web signal · store closures', 'Web signal · holiday calendar', 'BigQuery Graph · region → stores']
  },
  {
    q: 'Will a promotion on this product pay off?',
    tools: ['graph', 'whatif'],
    steps: [
      ['agent', 'plan', 'Planning: promotion decision → cost drivers and what-if simulation', 190],
      ['agent', 'tool gate', 'Tool gating: bq_graph · whatif_sim allowed', 20],
      ['graph', 'bq_graph', 'BigQuery Graph: product → labor, transport, packaging, loss', 560],
      ['whatif', 'whatif_sim', 'What-if: does sales uplift outweigh the added costs?', 900],
      ['llm', 'llm', 'Portkey → LLM: recommendation from the simulation', 1290],
      ['eval', 'eval', 'Evaluation harness: numbers checked against the simulation', 250]
    ],
    a: 'The projected sales uplift covers the extra transportation and packaging cost, but the added labor and expected loss push net margin slightly negative. As configured, the promotion is not worth running.',
    src: ['What-if simulation · uplift vs cost', 'BigQuery Graph · product → cost drivers']
  }
];

const agGraph = $('#agentGraph'), msgs = $('#msgs'), asks = $('#asks'), traceList = $('#trace');
agGraph.innerHTML = AG_ROWS.map((row, i) =>
  (i ? `<i class="ag-link" data-after="${AG_ROWS[i - 1].join(',')}"></i>` : '') +
  `<div class="ag-row${row.length > 1 ? ' tools' : ''}">${row.map(id =>
    `<div class="ag-n" data-id="${id}">${AG[id][0]}<small>${AG[id][1]}</small></div>`).join('')}</div>`
).join('');
asks.innerHTML = SCENARIOS.map((s, i) => `<button type="button" data-i="${i}">${s.q}</button>`).join('');

const agNode = id => $(`.ag-n[data-id="${id}"]`, agGraph);
function agLight(id) {
  $$('.ag-n.now', agGraph).forEach(n => n.classList.remove('now'));
  const n = agNode(id); n.classList.add('on', 'now');
  // light the connector that leads into this node's row
  $$('.ag-link', agGraph).forEach(l => {
    const next = l.nextElementSibling;
    if (next && next.querySelector(`[data-id="${id}"]`)) l.classList.add('on');
  });
}
function addMsg(cls, html) {
  const m = document.createElement('div');
  m.className = 'bubble ' + cls; m.innerHTML = html;
  msgs.append(m); msgs.scrollTop = msgs.scrollHeight; return m;
}
let agentBusy = false, lastAsked = 0;
const replayBtn = $('#replay');
async function askAgent(i) {
  if (agentBusy) return;
  agentBusy = true; lastAsked = i; replayBtn.disabled = true;
  const sc = SCENARIOS[i];
  $$('button', asks).forEach((b, j) => { b.disabled = true; b.classList.toggle('on', j === i); });
  msgs.innerHTML = ''; traceList.innerHTML = '';
  $$('.ag-n', agGraph).forEach(n => {
    n.classList.remove('on', 'now');
    n.classList.toggle('off', AG_ROWS[2].includes(n.dataset.id) && !sc.tools.includes(n.dataset.id));
  });
  $$('.ag-link', agGraph).forEach(l => l.classList.remove('on'));

  addMsg('user', esc(sc.q));
  agLight('ui');
  await sleep(350);
  const bot = addMsg('bot', '<span class="thinking"><b></b><b></b><b></b><span></span></span>');
  const status = $('.thinking span', bot);
  const total = sc.steps.reduce((s, st) => s + st[3], 0);
  let t = 0;
  for (const [node, name, label, ms] of sc.steps) {
    agLight(node);
    status.textContent = label;
    const li = document.createElement('li');
    li.className = 'span' + (node === 'eval' ? ' ok' : '');
    li.innerHTML = `<span class="sp">${name}</span><span class="bar"><i style="left:${(t / total * 100).toFixed(1)}%;width:${Math.max(ms / total * 100, 1.5).toFixed(1)}%"></i></span><span class="ms">${ms} ms</span>`;
    traceList.append(li);
    t += ms;
    await sleep(Math.min(300 + ms * 0.35, 900));
  }
  // stream the answer in, like the real UI
  bot.innerHTML = '<p class="ans"></p>';
  const ans = $('.ans', bot);
  if (RM) ans.textContent = sc.a;
  else for (let k = 0; k <= sc.a.length; k += 3) { ans.textContent = sc.a.slice(0, k); msgs.scrollTop = msgs.scrollHeight; await new Promise(r => setTimeout(r, 14)); }
  ans.textContent = sc.a;
  bot.insertAdjacentHTML('beforeend',
    `<div class="srcs">${sc.src.map(s => `<span>${esc(s)}</span>`).join('')}</div><p class="evalok">✓ passed evaluation harness · ${(total / 1000).toFixed(1)} s</p>`);
  msgs.scrollTop = msgs.scrollHeight;
  $$('.ag-n.now', agGraph).forEach(n => n.classList.remove('now'));
  $$('button', asks).forEach(b => { b.disabled = false; });
  replayBtn.disabled = false;
  agentBusy = false;
}
asks.addEventListener('click', e => { const b = e.target.closest('button'); if (b) askAgent(+b.dataset.i); });
// ▶ replays the current question (or the first one if none picked yet)
replayBtn.addEventListener('click', () => askAgent(lastAsked));
// play the first question once, the first time the section scrolls into view
const agentIO = new IntersectionObserver(es => {
  if (es[0].isIntersecting) { agentIO.disconnect(); if (!RM) setTimeout(() => askAgent(0), 400); }
}, { threshold: .5 });
agentIO.observe($('.agent'));

/* ---------- experience ---------- */
const jobs = {
  alb: { co: 'Albertsons Companies, Inc. (Retail GCC)', role: 'Advanced Data Engineer', when: 'Oct 2025 – Present', pts: ['Architected <strong>Merch360</strong> on BigQuery with conceptual, logical and physical models at store × product × day grain across ~2,200 stores and 250K+ products', 'Cut Merch360 processing from <strong>5 hours to 30 minutes</strong> via partitioning, schema and query tuning', 'Built batch and streaming ETL/ELT on GCP with Python, Spark and SQL; orchestrated with Airflow (Cloud Composer)', 'Automated data quality monitoring and reconciliation across sales, cost and shrink', 'Developed 4-week ML sales and margin forecasts with margin-at-risk alerts', 'Piloted <strong>Store Intelligence</strong>, a GenAI analytics platform (LangGraph on GKE, RAG, Portkey, LangSmith)', 'GitHub Actions CI/CD; Agile with Jira and Confluence'] },
  rk: { co: 'Riskonnect Inc.', role: 'Data Engineer', when: 'Nov 2023 – Sep 2025', pts: ['Designed batch and streaming pipelines and dbt models on GCP (BigQuery, Dataproc, Pub/Sub, GCS) at <strong>99.9% availability</strong>', 'Automated <strong>500+ monthly ingestion workflows</strong>, reducing manual intervention by 40%', 'Spark ETL processing <strong>10+ TB/day</strong> with lineage, privacy and access controls', 'CI/CD with GitLab + Airflow (−30% deployment errors)', 'Real-time Salesforce sync serving Looker and Tableau for 100+ stakeholders, SLA 99.5%', 'Coached 2 associate data engineers'] },
  tcs: { co: 'Tata Consultancy Services (TCS)', role: 'Data Engineer', when: 'Aug 2021 – Nov 2023', pts: ['PySpark, Dataproc and Pub/Sub ETL on multi-petabyte datasets for British Telecom, runtimes −30%', 'Migrated Oracle → GCP, infrastructure costs −20%', 'Tuned BigQuery SQL and built data quality frameworks with <strong>99% reporting accuracy</strong>', 'Production troubleshooting and RCA, incident resolution time −35%', 'Data modelling and schema design (OLAP/OLTP, relational and non-relational)'] }
};
const jobPanel = $('#jobPanel');
function job(b) {
  $$('.tab').forEach(x => { const on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; });
  const j = jobs[b.dataset.k];
  jobPanel.innerHTML = `<div class="hd"><div><b>${j.role}</b><br><span>${j.co}</span></div><span>${j.when}</span></div><ul>${j.pts.map(x => `<li>${x}</li>`).join('')}</ul>`;
  jobPanel.classList.remove('swap'); void jobPanel.offsetWidth; jobPanel.classList.add('swap');
}
$$('.tab').forEach(b => b.addEventListener('click', () => job(b)));
job($('.tab'));

/* ---------- stack filter + search ---------- */
const F = $('#chipFilters'), G = $('#chipGrid');
let cat = 'All', term = '';
const total = Object.values(SQL.STACK).flat().length;
function filterTools() {
  let n = 0;
  $$('.tool', G).forEach(t => {
    const on = (cat === 'All' || t.dataset.c === cat) && t.textContent.toLowerCase().includes(term);
    t.classList.toggle('dim', !on); n += on;
  });
  $('#toolCount').textContent = `${n} of ${total} tools`;
}
['All', ...Object.keys(SQL.STACK)].forEach((c, i) => {
  const b = document.createElement('button');
  b.className = 'chip' + (i ? '' : ' active'); b.textContent = c;
  b.addEventListener('click', () => { $$('.chip').forEach(x => x.classList.toggle('active', x === b)); cat = c; filterTools(); });
  F.append(b);
});
for (const [c, l] of Object.entries(SQL.STACK)) l.forEach(n => {
  const d = document.createElement('span'); d.className = 'tool'; d.dataset.c = c; d.textContent = n; G.append(d);
});
$('#toolSearch').addEventListener('input', e => { term = e.target.value.trim().toLowerCase(); filterTools(); });
$('#toolSearch').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; term = ''; filterTools(); e.target.blur(); } });
filterTools();

/* ---------- arrow-key movement inside button groups ---------- */
function roving(container, sel) {
  container.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const items = $$(sel, container), i = items.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const n = items[(i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length];
    n.focus(); n.click();
  });
}
roving($('#flow'), '.node'); roving($('.tabs'), '.tab'); roving($('.layers'), '.layer'); roving(F, '.chip');

/* ---------- scroll: progress, scrollspy, reveal ---------- */
const prog = $('#progress'); let ticking = false;
function onScroll() {
  const h = document.documentElement.scrollHeight - innerHeight;
  prog.style.transform = `scaleX(${h > 0 ? Math.min(scrollY / h, 1) : 0})`; ticking = false;
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();
const navLinks = $$('nav a');
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
$$('main section[id]').forEach(s => spy.observe(s));
const rev = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); }
}), { threshold: .12 });
$$('.reveal').forEach(el => rev.observe(el));

/* ---------- keyboard shortcuts ---------- */
const dlg = $('#keys');
$('#keysBtn').addEventListener('click', () => dlg.showModal());
const ORDER = ['top', 'pipeline', 'warehouse', 'agent', 'experience', 'stack', 'more', 'contact'];
const behavior = RM ? 'auto' : 'smooth';
function go(id) {
  if (id === 'top') scrollTo({ top: 0, behavior });
  else document.getElementById(id).scrollIntoView({ behavior, block: 'start' });
}
function currentIdx() {
  let idx = 0;
  ORDER.forEach((id, i) => { if (i && document.getElementById(id).getBoundingClientRect().top <= 120) idx = i; });
  return idx;
}
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || dlg.open) return;
  const t = e.target;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
  const k = e.key;
  if (k === '/') { e.preventDefault(); qIn.focus({ preventScroll: true }); $('#console').scrollIntoView({ behavior, block: 'center' }); }
  else if (k === '?') { e.preventDefault(); dlg.showModal(); }
  else if (/^[1-7]$/.test(k)) go(ORDER[+k]);
  else if (k === '0') go('top');
  else if (k === 'j' || k === 'J') go(ORDER[Math.min(ORDER.length - 1, currentIdx() + 1)]);
  else if (k === 'k' || k === 'K') go(ORDER[Math.max(0, currentIdx() - 1)]);
  else if (k === 'r' || k === 'R') { go('pipeline'); runPipeline(); }
  else if (k === 't' || k === 'T') toggleTheme();
});

/* ---------- background: drifting data particles ---------- */
const cv = $('#bg'), cx = cv.getContext('2d'); let P = [];
function size() {
  cv.width = innerWidth; cv.height = innerHeight;
  P = Array.from({ length: Math.min(70, innerWidth / 18) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, v: .2 + Math.random() * .5 }));
}
addEventListener('resize', size); size();
(function draw() {
  cx.clearRect(0, 0, cv.width, cv.height);
  cx.fillStyle = getComputedStyle(root).getPropertyValue('--a');
  P.forEach(p => { if (!RM) { p.y += p.v; if (p.y > cv.height) p.y = 0; } cx.fillRect(p.x, p.y, 2, 8); });
  if (!RM) requestAnimationFrame(draw);
})();
