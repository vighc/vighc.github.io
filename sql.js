/* Tiny in-browser SQL engine over resume data. Every value below comes from the resume. */
(function (g) {
  const STACK = {
    'Languages & DBs': ['SQL', 'Python', 'PL/SQL', 'BigQuery', 'Bigtable', 'Snowflake', 'NoSQL'],
    'Cloud': ['GCP', 'AWS', 'GKE', 'GCS', 'Cloud Functions', 'Terraform', 'Docker'],
    'Big Data': ['Spark', 'Kafka', 'Pub/Sub', 'Dataproc', 'Dataflow', 'Airflow', 'dbt', 'Athena'],
    'BI': ['Power BI', 'Looker', 'Tableau'],
    'GenAI': ['LangGraph', 'LangChain', 'RAG', 'Portkey', 'LangSmith', 'BigQuery Graph', 'LLM Eval'],
    'DevOps': ['GitHub Actions', 'GitLab', 'CI/CD', 'Jira', 'Confluence']
  };

  const DB = {
    engineers: {
      cols: ['name', 'role', 'experience_years', 'certifications', 'skills', 'cloud', 'location'],
      rows: [['Vighneshwara C', 'Senior Data Engineer', '5+', 'GCP ×3',
        'SQL, Python, BigQuery, Spark, Airflow, dbt, Kafka, LangGraph', 'GCP', 'Bengaluru, India']]
    },
    experience: {
      cols: ['company', 'role', 'start', 'end', 'location'],
      rows: [
        ['Albertsons Companies, Inc.', 'Advanced Data Engineer', '2025-10', 'present', 'Bengaluru'],
        ['Riskonnect Inc.', 'Data Engineer', '2023-11', '2025-09', 'Bengaluru'],
        ['Tata Consultancy Services', 'Data Engineer', '2021-08', '2023-11', 'Bengaluru']
      ]
    },
    impact: {
      cols: ['metric', 'value', 'context'],
      rows: [
        ['Merch360 processing time', '5h → 30min', 'Albertsons'],
        ['Stores modelled', '~2,200', 'Albertsons'],
        ['Products modelled', '250K+', 'Albertsons'],
        ['Margin visibility', 'next day (was a month)', 'Albertsons'],
        ['Metric investigation time', 'days → minutes', 'Albertsons'],
        ['Spark ETL volume', '10+ TB/day', 'Riskonnect'],
        ['Ingestion workflows automated', '500+ / month', 'Riskonnect'],
        ['Manual intervention', '−40%', 'Riskonnect'],
        ['Pipeline availability', '99.9%', 'Riskonnect'],
        ['Deployment errors', '−30%', 'Riskonnect'],
        ['SLA compliance', '99.5%', 'Riskonnect'],
        ['ETL runtime', '−30%', 'TCS'],
        ['Infrastructure cost', '−20%', 'TCS'],
        ['Reporting accuracy', '99%', 'TCS'],
        ['Incident resolution time', '−35%', 'TCS']
      ]
    },
    projects: {
      cols: ['name', 'company', 'summary'],
      rows: [
        ['Merch360', 'Albertsons', 'BigQuery warehouse, Raw → Curated → Cost Attribution → Gold, at store × product × day grain; processing cut from 5h to 30min'],
        ['Store Intelligence', 'Albertsons', 'GenAI conversational analytics: LangGraph agent on GKE with a React UI that answers why values changed'],
        ['RAG root-cause engine', 'Albertsons', 'BigQuery Graph + Confluence + web signals, LLM via Portkey; investigation time days → minutes'],
        ['BigQuery Graph models', 'Albertsons', 'Property models linking stores, products, equipment and cost drivers for multi-hop context'],
        ['What-if simulations', 'Albertsons', 'Promotion planning: does sales uplift outweigh labor, transportation, packaging and loss costs'],
        ['LLMOps', 'Albertsons', 'Portkey gateway, agent tool gating, LangSmith tracing, evaluation harness, GitHub Actions CI/CD to GKE'],
        ['4-week ML forecasts', 'Albertsons', 'Sales and margin forecasts in BigQuery with margin-at-risk alerts'],
        ['Salesforce real-time sync', 'Riskonnect', 'Streaming pipelines serving Looker and Tableau to 100+ stakeholders at 99.5% SLA'],
        ['Oracle → GCP migration', 'TCS', 'Large-scale migration for British Telecom; infrastructure cost −20%']
      ]
    },
    certifications: {
      cols: ['name', 'issuer'],
      rows: [
        ['Professional Data Engineer', 'Google Cloud'],
        ['Professional Database Engineer', 'Google Cloud'],
        ['Associate Cloud Engineer', 'Google Cloud']
      ]
    },
    awards: {
      cols: ['name', 'reason'],
      rows: [
        ['ACI Recognition', 'Timely delivery of Data Mesh metrics, including Labor and Warehouse Cost'],
        ['RK Spotlight Award', 'ETL solution delivered from POC to production on schedule'],
        ['Employee of the Month', 'Multiple times at TCS']
      ]
    }
  };
  DB.stack = { cols: ['tool', 'category'], rows: Object.entries(STACK).flatMap(([c, l]) => l.map(t => [t, c])) };

  const HELP = [
    'Tables:  ' + Object.keys(DB).join(', '),
    'Syntax:  SELECT cols | * | COUNT(*) FROM table',
    "         [WHERE col = 'x' AND col LIKE '%y%'] [ORDER BY col [DESC]] [LIMIT n]",
    'Also:    SHOW TABLES · DESCRIBE table · CLEAR',
    "Try:     SELECT tool FROM stack WHERE category = 'GenAI';"
  ].join('\n');

  const low = s => String(s).toLowerCase();

  function table(n) {
    const t = DB[low(n)];
    if (!t) throw new Error(`Table '${n}' not found. Run SHOW TABLES; to list them.`);
    return t;
  }

  function cmp(a, b) {
    const x = Number(a), y = Number(b);
    if (a !== '' && b !== '' && !isNaN(x) && !isNaN(y)) return x - y;
    return String(a).localeCompare(String(b));
  }

  function cond(c, cols) {
    const m = c.trim().match(/^(\w+)\s*(=|!=|<>|not\s+like|like)\s*(?:'([^']*)'|"([^"]*)"|(-?\d+(?:\.\d+)?))$/i);
    if (!m) throw new Error(`Can't parse condition: ${c.trim()}`);
    const idx = cols.indexOf(low(m[1]));
    if (idx < 0) throw new Error(`Unknown column '${m[1]}'. Columns: ${cols.join(', ')}`);
    const op = low(m[2]).replace(/\s+/g, ' ');
    const val = m[3] ?? m[4] ?? m[5];
    if (op.includes('like')) {
      const re = new RegExp('^' + val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i');
      return r => re.test(r[idx]) !== (op === 'not like');
    }
    const eq = r => low(r[idx]) === low(val);
    return op === '=' ? eq : r => !eq(r);
  }

  function run(input) {
    const q = String(input).replace(/;\s*$/, '').replace(/\s+/g, ' ').trim();
    if (!q) return null;
    const u = q.toUpperCase();
    if (u === 'HELP' || u === '?') return { msg: HELP };
    if (u === 'CLEAR') return { clear: true };
    if (u === 'SHOW TABLES') return { cols: ['table_name', 'rows'], rows: Object.keys(DB).map(k => [k, DB[k].rows.length]) };

    if (/^(drop|delete|update|insert|alter|truncate|create|merge)\b/i.test(q))
      throw new Error('This warehouse is read-only. SELECT away though.');

    let m = q.match(/^(?:describe|desc)\s+(\w+)$/i);
    if (m) return { cols: ['column'], rows: table(m[1]).cols.map(c => [c]) };

    m = q.match(/^select\s+(.+?)\s+from\s+[`"']?(?:[\w-]+\.)*(\w+)[`"']?(?:\s+where\s+(.+?))?(?:\s+order\s+by\s+(\w+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/i);
    if (!m) throw new Error("Couldn't parse that. Try: SELECT * FROM impact LIMIT 5;  (or type HELP)");
    const [, sel, tn, where, ob, dir, lim] = m;
    const t = table(tn);
    let rows = t.rows.slice();

    if (where) {
      const fs = where.split(/\s+and\s+/i).map(c => cond(c, t.cols));
      rows = rows.filter(r => fs.every(f => f(r)));
    }
    if (/^count\(\s*\*\s*\)$/i.test(sel.trim())) return { cols: ['count'], rows: [[rows.length]] };
    if (ob) {
      const i = t.cols.indexOf(low(ob));
      if (i < 0) throw new Error(`Unknown column '${ob}' in ORDER BY. Columns: ${t.cols.join(', ')}`);
      const s = dir && low(dir) === 'desc' ? -1 : 1;
      rows.sort((a, b) => cmp(a[i], b[i]) * s);
    }
    if (lim) rows = rows.slice(0, +lim);

    let cols = t.cols, idx = cols.map((_, i) => i);
    if (sel.trim() !== '*') {
      cols = sel.split(',').map(s => low(s.trim()));
      idx = cols.map(n => {
        const i = t.cols.indexOf(n);
        if (i < 0) throw new Error(`Unknown column '${n}' in ${low(tn)}. Columns: ${t.cols.join(', ')}`);
        return i;
      });
    }
    return { cols, rows: rows.map(r => idx.map(i => r[i])) };
  }

  g.SQL = { run, DB, STACK };
})(typeof window !== 'undefined' ? window : globalThis);
