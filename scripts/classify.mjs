// Keyword rules that sort each trial by target antigen, indication area, platform, cell type and sponsor type.
export const AG = [
  ['CD19', /\bCD-?19\b|19-28z|CART-?19|\bCAR-?19\b|axicabtagene|axi-cel|tisagenlecleucel|tisa-cel|lisocabtagene|liso-cel|brexucabtagene|brexu-cel|obecabtagene|obe-cel|relmacabtagene|relma-cel|varnimcabtagene|inaticabtagene|CABA-201|rese-cel|KYV-101|YTB323|rapcabtagene|GC012F|zamtocabtagene|zamto-cel/i],
  ['BCMA', /BCMA|ciltacabtagene|cilta-cel|idecabtagene|ide-cel|equecabtagene|eque-cel|zevorcabtagene|zevor-cel|anitocabtagene|anito-cel|GC012F|CT103A|MCARH125/i],
  ['CD22', /\bCD-?22\b/i], ['CD20', /\bCD-?20\b|MB-106/i],
  ['GPRC5D', /GPRC5D|MCARH109|arlocabtagene|arlo-cel|OriCAR-017|BMS-986393/i],
  ['CD7', /\bCD-?7\b/i], ['CD5', /\bCD-?5\b/i], ['CD30', /\bCD-?30\b/i], ['CD70', /\bCD-?70\b/i],
  ['CD123', /\bCD-?123\b/i], ['CLL-1', /\bCLL-?1\b|CLEC12A/i], ['CD33', /\bCD-?33\b/i], ['CD38', /\bCD-?38\b/i],
  ['SLAMF7', /SLAMF7|\bCS-?1\b/i], ['FcRL5', /FcRL5|FcRH5/i], ['CD79b', /CD79b/i], ['IL1RAP', /IL-?1RAP/i],
  ['GD2', /\bGD-?2\b/i], ['B7-H3', /B7-?H3|CD276/i], ['Claudin18.2', /claudin ?18\.?2|CLDN18\.?2|\bCT041\b|satricabtagene|satri-cel/i],
  ['GPC3', /\bGPC-?3\b|glypican[- ]?3/i], ['HER2', /\bHER-?2\b/i], ['Mesothelin', /mesothelin|\bMSLN\b/i], ['DLL3', /DLL-?3/i],
  ['IL13Rα2', /IL-?13 ?R/i], ['EGFR', /EGFR/i], ['PSMA', /PSMA/i], ['PSCA', /PSCA/i], ['MUC1', /MUC-?1\b/i],
  ['CEA', /\bCEA\b|CEACAM5/i], ['NKG2D', /NKG2D/i], ['ROR1', /ROR-?1\b/i], ['GUCY2C', /GUCY2C/i], ['LGR5', /LGR5/i],
  ['CD318', /CD318|CDCP1/i], ['Nectin-4', /nectin-?4/i], ['TROP2', /TROP-?2/i], ['EpCAM', /EpCAM/i], ['CD133', /\bCD-?133\b/i],
];
const AREA = [
  ['Autoimmune', /lupus|\bSLE\b|myasthenia|systemic sclerosis|scleroderma|multiple sclerosis|myositis|vasculitis|rheumatoid|neuromyelitis|NMOSD|Sj[öo]gren|autoimmun|nephropathy|nephrotic|glomerul|pemphigus|\bITP\b|immune thrombocytopenia|IgG4|NMDA|CIDP|antiphospholipid|Crohn|colitis|psoriasis|hemolytic anemia|ANCA/i],
  ['Multiple myeloma', /myeloma|plasma cell|amyloidosis|POEMS/i],
  ['T-cell malignancies', /T[- ]cell (lymphoma|leuk|malig|neoplasm)|T-ALL|T-LBL|T[- ]lymphoblastic|NK\/T|S[ée]zary|mycosis fungoides/i],
  ['AML / MDS', /myeloid leuk|\bAML\b|myelodysplas|\bMDS\b|myeloid neoplasm|BPDCN|blastic plasmacytoid/i],
  ['B-cell ALL', /[Ll]ymphoblastic|\bB-?ALL\b|\bALL\b/],
  ['CLL', /chronic lymphocytic|\bCLL\b(?!-?1)|\bSLL\b|Richter/i],
  ['Lymphoma', /lymphoma|DLBCL|LBCL|mantle|follicular|Hodgkin|Burkitt|Waldenstr|\bNHL\b/i],
  ['Other hematologic', /leuk|hematolog|haematolog|B[- ]cell malig/i],
  ['Solid tumors', /cancer|carcinoma|tumou?r|gliom|glioblastoma|neuroblastoma|sarcoma|melanoma|mesothelioma|metasta|neoplasm|blastoma|DIPG|ependymoma|solid/i],
  ['Infectious disease', /\bHIV\b|hepatitis B|\bHBV\b|fungal|\bCMV\b/i],
];
const STATUS = { RECRUITING: 'Recruiting', NOT_YET_RECRUITING: 'Not yet recruiting', ACTIVE_NOT_RECRUITING: 'Active, not recruiting', ENROLLING_BY_INVITATION: 'Enrolling by invitation' };
const PHASE = { EARLY_PHASE1: 'Early phase 1', PHASE1: 'Phase 1', 'PHASE1, PHASE2': 'Phase 1/2', PHASE2: 'Phase 2', 'PHASE2, PHASE3': 'Phase 2/3', PHASE3: 'Phase 3', PHASE4: 'Phase 4', NA: 'Not applicable', '': 'Not applicable' };

export function classify(r) {
  const prod = `${r.title} ${r.interventions}`;
  const all = `${prod} ${r.conditions}`;
  const antigens = AG.filter(([, re]) => re.test(prod)).map(([n]) => n);
  const carWords = /\bCARs?\b|CAR-?T|CART|UCAR|CAR-?NK/.test(r.interventions) || /chimeric antigen|cabtagene/i.test(r.interventions);
  const titleCar = (/\bCARs?\b|CAR-?T|CART/.test(r.title) || /chimeric antigen/i.test(r.title)) && !/vaccin|prophyla|tocilizumab|anakinra|siltuximab|infection|management of|quality of life|exercise|nutrition|toxicit(y|ies) (prevention|management)/i.test(all);
  const sp = r.sponsor || '';
  const stype = /\bCo\.|\b(Inc|LLC|Ltd|Limited|GmbH|Corp|Corporation|Company|AG|plc|B\.V|Pty|S\.A)\b|Pharma|Biotech|Therapeutics|Bioscience|Biopharm|Medicines|\bBio\b/i.test(sp) ? 'Industry'
    : (/universit|hospital|college|institut|cent(er|re)|clinic|medical|school|foundation|national|academy|\bNCI\b|Sloan|Mayo|Hutchinson|children|health|council|ministry|group|society|research/i.test(sp) ? 'Academic / hospital' : 'Industry');
  const platform = /in[- ]vivo/i.test(prod) ? 'In vivo'
    : (/allogene(ic|ous)(?![- ](hematopoietic|stem|HSCT|transplant|HCT|bone|SCT))|universal|UCAR|off[- ]the[- ]shelf|healthy[- ]donor|iPSC|\bAllo-(?!HSCT|SCT|HCT)/i.test(prod) ? 'Allogeneic' : 'Autologous');
  const cell = /CAR[- ]?NKT|\biNKT\b|\bNKT\b/.test(prod) ? 'CAR-NKT'
    : /CAR[- ]?NK\b|\bNK[- ]cells?\b|natural killer/i.test(prod) ? 'CAR-NK'
    : /CAR[- ]?M\b|macrophage/i.test(prod) ? 'CAR-macrophage'
    : /γδ|gamma[- ]?delta/i.test(prod) ? 'CAR-γδ T'
    : /\bTregs?\b|regulatory T/i.test(prod) ? 'CAR-Treg'
    : /EBVST|virus[- ]specific T|\bVSTs?\b/i.test(prod) ? 'CAR-virus-specific T'
    : 'CAR-T';
  return {
    nct_id: r.nct_id,
    title: r.title,
    antigens,
    area: (AREA.find(([, re]) => re.test(all)) || ['Other'])[0],
    phase: PHASE[r.phase] || r.phase,
    status: STATUS[r.status] || r.status,
    sponsor: sp,
    sponsor_type: stype,
    platform,
    cell_type: cell,
    car_product: antigens.length > 0 || carWords || titleCar,
    enrollment: r.enrollment,
    start_date: r.start_date,
    countries: r.countries,
    conditions: r.conditions,
    interventions: r.interventions,
  };
}

// PubMed topic for each antigen / area / platform filter on the page.
export const AG_TERM = { 'Claudin18.2': 'claudin 18.2', 'CLL-1': 'CLL1', 'IL13Rα2': 'IL13RA2', CD318: 'CDCP1', 'Nectin-4': 'nectin-4' };
export const AREA_TERM = { Autoimmune: 'autoimmune', 'Solid tumors': 'solid tumor', 'Multiple myeloma': 'multiple myeloma', 'B-cell ALL': 'acute lymphoblastic leukemia', Lymphoma: 'lymphoma', 'AML / MDS': 'acute myeloid leukemia', 'T-cell malignancies': 'T-cell malignancies', CLL: 'chronic lymphocytic leukemia', 'Infectious disease': 'HIV' };
export const PLAT_TERM = { Allogeneic: 'allogeneic', 'In vivo': 'in vivo' };
export const TOPICS = ['', ...AG.map(([n]) => AG_TERM[n] || n), ...Object.values(AREA_TERM), ...Object.values(PLAT_TERM)];
