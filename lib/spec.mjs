import { readFileSync } from 'node:fs';
import Ajv from 'ajv';

export const schema = JSON.parse(readFileSync(new URL('../schema/diagram.schema.json', import.meta.url), 'utf8'));
const check = new Ajv({ allErrors: true }).compile(schema);
export const flowKinds = (
  'terminator process decision data predefined-process manual-input manual-operation document multi-document ' +
  'stored-data database internal-storage preparation delay display on-page off-page merge extract sort collate ' +
  'loop-start loop-end annotation sequential-storage card paper-tape parallel-mode'
).split(' ');
export const families = {
  flowchart: flowKinds,
  'alur-penelitian': flowKinds,
  'kerangka-pikir': ['konsep', 'masalah', 'teori', 'hasil', 'variabel', 'mediator', 'moderator'],
  'kerangka-konseptual': ['konsep', 'variabel', 'mediator', 'moderator', 'laten', 'indikator'],
  fishbone: ['efek', 'kategori', 'penyebab'],
  dfd: ['entitas-eksternal', 'proses', 'penyimpanan'],
  'uml-use-case': ['aktor', 'use-case'],
  'uml-activity': ['initial', 'final', 'action', 'decision', 'merge-node', 'fork', 'join', 'object'],
  'uml-sequence': ['participant', 'aktor'],
  'uml-class': ['class', 'interface', 'enum'],
  erd: ['entitas', 'relasi', 'atribut'],
  hierarki: ['unit'],
  gantt: [],
  sem: ['laten', 'indikator', 'variabel', 'galat', 'mediator', 'moderator'],
  waterfall: ['tahap', 'luaran'],
  sdlc: ['tahap', 'luaran', 'decision'],
  prototyping: ['tahap', 'luaran', 'decision'],
  addie: ['tahap', 'luaran'],
  '4d': ['tahap', 'luaran'],
  'borg-gall': ['tahap', 'luaran'],
  eksperimen: ['kelompok', 'perlakuan', 'pengukuran', 'alokasi'],
  ptk: ['tahap', 'siklus', 'decision'],
};

const specialEdges = {
  'uml-use-case': ['association','include','extend','generalization'],
  'uml-sequence': ['flow','async','return'],
  'uml-class': ['association','generalization','realization','aggregation','composition','dependency'],
  erd: ['association'],
  hierarki: ['association'],
  sem: ['flow', 'moderation', 'correlation'],
  'kerangka-konseptual': ['flow', 'moderation', 'correlation'],
  'kerangka-pikir': ['flow', 'moderation', 'correlation'],
  flowchart: ['flow','annotation'],
  'alur-penelitian': ['flow','annotation'],
};

export function validate(spec) {
  if (!check(spec)) return check.errors.map(e => `${e.instancePath || '/'}: ${e.message}`);
  const errors = [];
  const {type, nodes = [], edges = [], lanes = [], notation, level} = spec;
  const kinds = families[type];
  if (notation && !(type === 'dfd' ? ['yourdon', 'gane-sarson'] : type === 'erd' ? ['chen', 'crow-foot'] : []).includes(notation))
    errors.push('Notasi tidak sesuai dengan jenis diagram.');
  if (level !== undefined && type !== 'dfd') errors.push('Level hanya berlaku untuk DFD.');
  if (lanes.length && (!['flowchart','alur-penelitian','uml-activity'].includes(type) || spec.direction === 'LR'))
    errors.push('Swimlane tersedia untuk flowchart/aktivitas dengan arah TB.');
  const laneIds = new Set(lanes.map(lane => lane.id));
  if (laneIds.size !== lanes.length) errors.push('ID swimlane harus unik.');
  const ids = new Map();
  for (const n of nodes) {
    if (!kinds.includes(n.kind)) errors.push(`${n.id}: simbol ${n.kind} tidak berlaku untuk ${type}.`);
    if (ids.has(n.id)) errors.push(`ID simpul ganda: ${n.id}.`);
    ids.set(n.id, n);
    if ((n.lane || lanes.length) && !laneIds.has(n.lane)) errors.push(`${n.id}: swimlane tidak ditemukan.`);
    if ((n.attributes || n.operations) && !(type === 'uml-class' || (type === 'erd' && notation !== 'chen' && n.kind === 'entitas')))
      errors.push(`${n.id}: kompartemen hanya untuk kelas atau entitas crow’s foot.`);
    if (n.operations && type !== 'uml-class') errors.push(`${n.id}: operasi hanya untuk kelas UML.`);
    if (type === 'erd' && notation !== 'chen' && n.kind !== 'entitas') errors.push(`${n.id}: crow’s foot menggunakan simpul entitas saja.`);
  }
  for (const [i, e] of edges.entries()) {
    const a = ids.get(e.from), b = ids.get(e.to), mark = `Relasi ${i + 1}`;
    if (!a || !b) { errors.push(`${mark}: simpul asal atau tujuan tidak ditemukan.`); continue; }
    const kind = e.kind || implicitEdge(type);
    if (!(specialEdges[type] || ['flow']).includes(kind)) errors.push(`${mark}: ${kind} tidak berlaku untuk ${type}.`);
    if (type === 'dfd' && (!e.label || ![a.kind,b.kind].includes('proses')))
      errors.push(`${mark}: aliran DFD perlu nama data dan melibatkan proses.`);
    if (type === 'uml-use-case' && (['include','extend'].includes(kind) ? a.kind !== 'use-case' || b.kind !== 'use-case' :
      kind === 'generalization' ? a.kind !== b.kind : a.kind === b.kind))
      errors.push(`${mark}: ujung relasi use case tidak sesuai.`);
    if (type === 'erd' && notation === 'chen' &&
      !([[a.kind,b.kind],[b.kind,a.kind]].some(([first,second]) =>
        (first === 'entitas' && second === 'relasi') || (first === 'atribut' && ['entitas','relasi'].includes(second)))))
      errors.push(`${mark}: Chen menghubungkan entitas dengan relasi, atau atribut dengan entitas/relasi.`);
    if (type === 'erd' && notation !== 'chen' &&
      ![e.fromCardinality,e.toCardinality].every(v => ['0..1','1','0..*','1..*'].includes(v)))
      errors.push(`${mark}: kedua kardinalitas crow’s foot wajib (0..1, 1, 0..*, 1..*).`);
    if (type !== 'erd' && type !== 'uml-class' && (e.fromCardinality || e.toCardinality))
      errors.push(`${mark}: kardinalitas hanya berlaku untuk ERD atau kelas UML.`);
    if (type === 'uml-sequence' && !e.label) errors.push(`${mark}: pesan sequence perlu nama.`);
    if (kind === 'moderation' && (a.kind !== 'moderator' || edges.filter(target =>
      target.from === e.pathFrom && target.to === e.to && (!target.kind || target.kind === 'flow')).length!==1))
      errors.push(`${mark}: moderator harus menunjuk satu jalur yang unik (pathFrom → to).`);
    else if (e.pathFrom && kind !== 'moderation') errors.push(`${mark}: pathFrom hanya untuk moderasi.`);
    if (type === 'fishbone' && !((a.kind === 'kategori' && b.kind === 'efek') || (a.kind === 'penyebab' && b.kind === 'kategori')))
      errors.push(`${mark}: fishbone memakai penyebab → kategori → efek.`);
  }
  if (type === 'dfd' && level === 0 && (nodes.filter(n => n.kind === 'proses').length !== 1 || nodes.some(n => n.kind === 'penyimpanan')))
    errors.push('DFD konteks (level 0) perlu satu proses dan tanpa penyimpanan internal.');
  if (type === 'fishbone' && (nodes.filter(n => n.kind === 'efek').length !== 1 ||
    !nodes.some(n => n.kind === 'kategori') ||
    nodes.some(n => n.kind !== 'efek' && edges.filter(e => e.from === n.id).length !== 1)))
    errors.push('Fishbone perlu satu efek, minimal satu kategori, dan satu induk untuk setiap penyebab/kategori.');
  if (type === 'gantt') for (const task of spec.tasks) if (task.end < task.start || task.end > spec.periods.length)
    errors.push(`${task.label}: rentang jadwal di luar periode atau terbalik.`);
  return errors;
}

export function implicitEdge(type) {
  return ['hierarki','uml-use-case','uml-class','erd'].includes(type) ? 'association' : 'flow';
}
