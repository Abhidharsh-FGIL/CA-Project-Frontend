/**
 * Question-bank workbook: one sheet per exam stage with every unit and its questions by difficulty, and for SSC CHSL a
 * sheet per tier showing which earlier-exam unit (RRB NTPC / TNPSC) each borrowed question came from.
 *
 *   $env:API_TOKEN = "<admin bearer token>"          # PowerShell — never commit or paste it
 *   $env:ORG_ID    = "<org id>"                      # optional, as the admin app sends it
 *   npx vite-node scripts/unit-difficulty-report.ts
 *
 * Optional: $env:API_BASE_URL (default https://mygovexams.com/school_assessment), $env:OUT (default
 * question-bank-units.xlsx).
 *
 * Placement uses the portal's own rules (src/lib/unit-pool.ts), so counts match the admin unit picker — except
 * questions placed only by their collection's title, which the question list does not carry.
 */
import { writeFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { TNPSC_GROUPS, findUnit, stageUnits, type TnpscStage } from '../src/config/tnpsc';
import { unitIdsOf } from '../src/lib/unit-pool';
import { asQuestionDifficulty } from '../src/lib/eval-difficulty';

const BASE = (process.env.API_BASE_URL ?? 'https://mygovexams.com/school_assessment').replace(/\/$/, '');
const TOKEN = process.env.API_TOKEN;
const OUT = process.env.OUT ?? 'question-bank-units.xlsx';
if (!TOKEN) {
  console.error('Set API_TOKEN to an admin bearer token first.');
  process.exit(1);
}

const params = new URLSearchParams();
if (process.env.ORG_ID) params.set('org_id', process.env.ORG_ID);
console.log('Downloading the question bank…');
const res = await fetch(`${BASE}/api/v1/evaluation/questions?${params}`, { headers: { Authorization: `Bearer ${TOKEN}` } });
if (!res.ok) {
  console.error(`Request failed: ${res.status} ${res.statusText}`);
  process.exit(1);
}
const questions = ((await res.json()) as any[]).map(q => ({ ...q, text: q.question_text ?? q.text }));
console.log(`Questions in bank: ${questions.length}`);

type Level = 'easy' | 'medium' | 'hard' | 'none';
const levelOf = (q: any): Level => asQuestionDifficulty(q.difficulty) ?? 'none';
const blank = () => ({ easy: 0, medium: 0, hard: 0, none: 0 });
const total = (t: Record<Level, number>) => t.easy + t.medium + t.hard + t.none;
const HEAD = ['Simple', 'Medium', 'Complex', 'No difficulty', 'Total'];
const cells = (t: Record<Level, number>) => [t.easy, t.medium, t.hard, t.none, total(t)];

// Every stage with a unit list, labelled "<exam> — <stage>".
const stages: Array<{ exam: string; stage: TnpscStage }> = TNPSC_GROUPS.flatMap(g =>
  g.stages.filter(st => stageUnits(st).length > 0).map(stage => ({ exam: g.name, stage })),
);
const isChsl = (st: TnpscStage) => /^ssc-chsl/.test(st.id);

// Earlier exams a CHSL question can come from, searched in this order when it names no unit of its own.
const SOURCE_STAGES = stages.filter(s => !isChsl(s.stage));
const PREFIX_EXAM: Array<[RegExp, string]> = [
  [/^n1-/, 'RRB NTPC CBT-1 (UG)'],
  [/^ng-/, 'RRB NTPC CBT-1 (Graduate)'],
  [/^n2-/, 'RRB NTPC CBT-2'],
  [/^g4-/, 'TNPSC Group 4'],
  [/^g2-/, 'TNPSC Group 2'],
  [/^g1-/, 'TNPSC Group 1'],
];

function unitName(id: string): string {
  for (const { stage } of stages) {
    const u = findUnit(stage, id);
    if (u) return u.name;
  }
  return id;
}

/** Where a question in a CHSL unit came from: its own exam and unit. */
function sourceOf(q: any): { exam: string; unitId: string; unit: string } {
  const own = String(q.unit_id ?? q.tnpsc_unit_id ?? '').trim();
  if (/^c[12]-/.test(own)) return { exam: 'SSC CHSL (own question)', unitId: own, unit: unitName(own) };
  const byPrefix = PREFIX_EXAM.find(([re]) => re.test(own));
  if (own && byPrefix) return { exam: byPrefix[1], unitId: own, unit: unitName(own) };
  for (const { exam, stage } of SOURCE_STAGES) {
    const id = unitIdsOf(stage, q)[0];
    if (id) return { exam, unitId: id, unit: unitName(id) };
  }
  return { exam: 'Unknown', unitId: '', unit: `Subject: ${q.subject ?? '—'} / Topic: ${q.chapter ?? q.topic ?? '—'}` };
}

const wb = XLSX.utils.book_new();
const summary: any[][] = [['Exam', 'Stage', 'Units', 'Units with no questions', ...HEAD]];
const usedNames = new Set<string>();
const sheetName = (s: string) => {
  let n = s.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim();
  for (let i = 2; usedNames.has(n); i++) n = `${n.slice(0, 28)} ${i}`;
  usedNames.add(n);
  return n;
};

for (const { exam, stage } of stages) {
  const units = stageUnits(stage);
  const tally = new Map(units.map(u => [u.unit.id, blank()]));
  // CHSL: CHSL unit → source key → counts.
  const sources = new Map<string, Map<string, { src: ReturnType<typeof sourceOf>; t: Record<Level, number> }>>();
  const stageTotal = blank();
  const seen = new Set<any>();

  for (const q of questions) {
    const ids = unitIdsOf(stage, q);
    if (ids.length === 0) continue;
    const lv = levelOf(q);
    if (!seen.has(q)) {
      seen.add(q);
      stageTotal[lv] += 1;
    }
    for (const id of ids) {
      const t = tally.get(id);
      if (!t) continue;
      t[lv] += 1;
      if (isChsl(stage)) {
        const src = sourceOf(q);
        const key = `${src.exam}|${src.unitId}|${src.unit}`;
        const m = sources.get(id) ?? new Map();
        const row = m.get(key) ?? { src, t: blank() };
        row.t[lv] += 1;
        m.set(key, row);
        sources.set(id, m);
      }
    }
  }

  const rows: any[][] = [
    [`${exam} — ${stage.name}`],
    [`Questions in this stage's units: ${total(stageTotal)} (a question in two units counts in both rows)`],
    [],
    ['Section', 'Unit', 'Unit id', 'Syllabus questions', ...HEAD],
  ];
  for (const { unit, sectionName } of units) rows.push([sectionName, unit.name, unit.id, unit.questions ?? '', ...cells(tally.get(unit.id)!)]);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 34 }, { wch: 48 }, { wch: 44 }, { wch: 10 }, ...HEAD.map(() => ({ wch: 12 }))];
  XLSX.utils.book_append_sheet(wb, ws, sheetName(`${exam} ${stage.short_name ?? ''}`));

  summary.push([exam, stage.name, units.length, units.filter(u => total(tally.get(u.unit.id)!) === 0).length, ...cells(stageTotal)]);

  if (isChsl(stage)) {
    const map: any[][] = [
      [`${exam} — where each unit's questions come from`],
      [],
      ['CHSL section', 'CHSL unit', 'CHSL unit id', 'Source exam', 'Source unit', 'Source unit id', ...HEAD],
    ];
    for (const { unit, sectionName } of units) {
      const m = sources.get(unit.id);
      if (!m || m.size === 0) {
        map.push([sectionName, unit.name, unit.id, '— none —', '', '', 0, 0, 0, 0, 0]);
        continue;
      }
      for (const { src, t } of [...m.values()].sort((a, b) => total(b.t) - total(a.t)))
        map.push([sectionName, unit.name, unit.id, src.exam, src.unit, src.unitId, ...cells(t)]);
    }
    const ms = XLSX.utils.aoa_to_sheet(map);
    ms['!cols'] = [{ wch: 30 }, { wch: 40 }, { wch: 44 }, { wch: 26 }, { wch: 48 }, { wch: 40 }, ...HEAD.map(() => ({ wch: 12 }))];
    XLSX.utils.book_append_sheet(wb, ms, sheetName(`${exam} ${stage.short_name ?? ''} sources`));
  }
}

summary.push([], ['Questions in bank', questions.length]);
const ss = XLSX.utils.aoa_to_sheet(summary);
ss['!cols'] = [{ wch: 30 }, { wch: 50 }, { wch: 8 }, { wch: 12 }, ...HEAD.map(() => ({ wch: 12 }))];
XLSX.utils.book_append_sheet(wb, ss, sheetName('Summary'));
wb.SheetNames.unshift(wb.SheetNames.pop()!); // Summary first

writeFileSync(OUT, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
console.log(`Wrote ${OUT} — ${wb.SheetNames.length} sheets.`);
