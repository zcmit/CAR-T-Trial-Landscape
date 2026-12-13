// Fetches active CAR-T trials, key PubMed papers and recent bioRxiv CAR preprints,
// and writes them as JSON for the static site. Run with Node 20+: node scripts/build-data.mjs
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { classify, TOPICS } from './classify.mjs';

const OUT = new URL('../site/data/', import.meta.url);
const UA = { 'User-Agent': 'car-t-trial-landscape (GitHub Actions)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(1500 * i);
    }
  }
}

async function fetchTrials() {
  const base = 'https://clinicaltrials.gov/api/v2/studies';
  const params = new URLSearchParams({
    'query.intr': '"CAR-T" OR "chimeric antigen receptor" OR "CAR T"',
    'filter.overallStatus': 'RECRUITING,NOT_YET_RECRUITING,ACTIVE_NOT_RECRUITING,ENROLLING_BY_INVITATION',
    'filter.advanced': 'AREA[StudyType]INTERVENTIONAL',
    fields: 'NCTId,BriefTitle,OverallStatus,Phase,Condition,InterventionName,LeadSponsorName,EnrollmentCount,StartDate,LocationCountry',
    pageSize: '1000',
    countTotal: 'true',
  });
  const studies = [];
  let total = null;
  let token = null;
  do {
    if (token) params.set('pageToken', token); else params.delete('pageToken');
    const page = await getJSON(`${base}?${params}`);
    if (total == null) total = page.totalCount;
    studies.push(...(page.studies || []));
    token = page.nextPageToken;
  } while (token);
  const rows = studies.map((s) => {
    const p = s.protocolSection || {};
    return classify({
      nct_id: p.identificationModule?.nctId,
      title: p.identificationModule?.briefTitle || '',
      status: p.statusModule?.overallStatus || '',
      phase: (p.designModule?.phases || []).join(', '),
      conditions: (p.conditionsModule?.conditions || []).join('; '),
      interventions: (p.armsInterventionsModule?.interventions || []).map((i) => i.name).join('; '),
      sponsor: p.sponsorCollaboratorsModule?.leadSponsor?.name || '',
      enrollment: p.designModule?.enrollmentInfo?.count ?? null,
      start_date: p.statusModule?.startDateStruct?.date || '',
      countries: [...new Set((p.contactsLocationsModule?.locations || []).map((l) => l.country).filter(Boolean))],
    });
  }).filter((r) => r.nct_id);
  if (rows.length < 100) throw new Error(`Only ${rows.length} trials came back; keeping the previous data.`);
  return { total, rows };
}

async function fetchPapers() {
  const eu = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
  const out = {};
  for (const topic of TOPICS) {
    const term = `${topic} chimeric antigen receptor T cells AND (Clinical Trial[Publication Type] OR Review[Publication Type])`.trim();
    const s = await getJSON(`${eu}/esearch.fcgi?${new URLSearchParams({ db: 'pubmed', term, retmax: '12', sort: 'relevance', datetype: 'pdat', mindate: '2021', maxdate: '3000', retmode: 'json' })}`);
    const ids = s.esearchresult?.idlist || [];
    await sleep(400);
    if (!ids.length) { out[topic] = []; continue; }
    const m = await getJSON(`${eu}/esummary.fcgi?${new URLSearchParams({ db: 'pubmed', id: ids.join(','), retmode: 'json' })}`);
    await sleep(400);
    out[topic] = ids.map((id) => m.result?.[id]).filter(Boolean).map((a) => ({
      pmid: a.uid,
      year: String(a.pubdate || '').slice(0, 4),
      first_author: (a.authors?.[0]?.name || '') + ((a.authors || []).length > 1 ? ' et al.' : ''),
      title: a.title || '',
      journal: a.source || a.fulljournalname || '',
      type: (a.pubtype || []).filter((t) => /Clinical Trial|Review|Meta-Analysis/.test(t)).join(', '),
      doi: (a.articleids || []).find((x) => x.idtype === 'doi')?.value || '',
    }));
  }
  return out;
}

async function fetchPreprints(days = 45) {
  const to = new Date();
  const from = new Date(to.getTime() - days * 864e5);
  const d = (x) => x.toISOString().slice(0, 10);
  const hits = new Map();
  for (const cat of ['immunology', 'cancer_biology']) {
    for (let cursor = 0; cursor < 5000; cursor += 100) {
      const page = await getJSON(`https://api.biorxiv.org/details/biorxiv/${d(from)}/${d(to)}/${cursor}?category=${cat}`);
      const items = page.collection || [];
      for (const p of items) {
        const txt = `${p.title || ''} ${p.abstract || ''}`;
        if ((/\bCARs?\b|CAR-?(T|NK|M)\b/.test(txt) || /chimeric antigen receptor/i.test(txt)) && !hits.has(p.doi)) {
          const authors = String(p.authors || '');
          hits.set(p.doi, { doi: p.doi, date: p.date, title: p.title, first_author: authors.split(';')[0].trim() + (authors.includes(';') ? ' et al.' : ''), category: p.category });
        }
      }
      if (items.length < 100) break;
      await sleep(300);
    }
  }
  return [...hits.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

await mkdir(OUT, { recursive: true });
const updated = new Date().toISOString();
let prev = {};
try { prev = JSON.parse(await readFile(new URL('meta.json', OUT), 'utf8')); } catch { /* first run */ }
const meta = { updated, sources: { ...(prev.sources || {}) } };
const jobs = [
  ['trials', fetchTrials],
  ['papers', fetchPapers],
  ['preprints', () => fetchPreprints(45)],
];
let failures = 0;
for (const [name, fn] of jobs) {
  try {
    const data = await fn();
    await writeFile(new URL(`${name}.json`, OUT), JSON.stringify(data));
    meta.sources[name] = { ok: true, at: updated };
    console.log(`${name}: ok`);
  } catch (e) {
    failures++;
    meta.sources[name] = { ...(meta.sources[name] || {}), ok: false, failed_at: updated, error: String(e.message || e) };
    console.error(`${name}: FAILED, keeping previous file. ${e.message || e}`);
  }
}
await writeFile(new URL('meta.json', OUT), JSON.stringify(meta, null, 2));
if (failures === jobs.length) process.exit(1);
