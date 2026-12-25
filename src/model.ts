export type Box = { x: number; y: number; w: number; h: number };
export type Page = {
  id: string;
  w: number;
  h: number;
  rot: number;
  text: string;
  ocr?: string;
  hint?: string;
  blank?: boolean;
  recognition?: Analysis;
  index: number;
};
export type Kind =
  | 'text'
  | 'date'
  | 'check'
  | 'cross'
  | 'radio'
  | 'initial'
  | 'sign'
  | 'image'
  | 'draw'
  | 'highlight'
  | 'choice';
export type Mark = Box & {
  id: string;
  page: number;
  type: Kind;
  value: string;
  label: string;
  role: string;
  size: number;
  native?: string;
  on?: string;
  options?: string[];
  readonly?: boolean;
  required?: boolean;
  origin?: string;
  dirty?: boolean;
  align?: 'left' | 'center' | 'right';
  color?: string;
  format?: string;
  key?: string;
  confidence?: number;
  multi?: boolean;
};
export type Result = {
  id: string;
  file: string;
  preview: string;
  ext: string;
  bytes: number;
  before: number;
  target?: number;
  protected?: boolean;
  name?: string;
};
export type Doc = {
  id: string;
  kind: 'draft' | 'template' | 'completed';
  source: string;
  original: string;
  digest: string;
  title: string;
  page: number;
  pages: Page[];
  marks: Mark[];
  locked?: boolean;
  filled?: boolean;
  derived?: boolean;
  scan?: boolean;
  favorite?: boolean;
  folder?: string;
  trash?: number;
  created: number;
  updated: number;
  bytes: number;
  revision?: number;
  version?: number;
  fingerprint?: string;
  result?: Result;
  dismissed?: string[];
};
export type Profile = {
  kind: 'profile';
  id: string;
  name: string;
  role: string;
  category: string;
  fields: [string, string][];
  updated: number;
};
export type Signature = {
  kind: 'signature';
  id: string;
  strokes: string;
  updated: number;
};
export type Settings = {
  kind: 'settings';
  id: 'settings';
  theme: string;
  ar: boolean;
  date: string;
  editable: boolean;
  secure: boolean;
  lock: boolean;
  timeout: number;
  mask: boolean;
};
export type Entry = Doc | Profile | Signature | Settings;
export type Photo = {
  ref: string;
  w: number;
  h: number;
  points: number[];
  detected?: number[];
  found?: boolean;
  uri: string;
  hint: string;
  mode: string;
  rot: number;
};
export type Analysis = {
  labels: (Box & { text: string })[];
  lines: Box[];
  ocr: string;
  blank: boolean;
};
export const defaults: Settings = {
  id: 'settings',
  kind: 'settings',
  theme: 'auto',
  ar: false,
  date: 'MM/DD/YYYY',
  editable: false,
  secure: false,
  lock: false,
  timeout: 60000,
  mask: false,
};
export const uid = () =>
  Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
export const bytes = (b: number) =>
  b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : Math.ceil(b / 1024) + ' KB';
export const dateString = (fmt: string, d = new Date()) =>
  fmt
    .replace('YYYY', String(d.getFullYear()))
    .replace('MM', String(d.getMonth() + 1).padStart(2, '0'))
    .replace('DD', String(d.getDate()).padStart(2, '0'));
export function mark(type: Kind, page: number, x: number, y: number): Mark {
  const square = ['check', 'cross', 'radio'].includes(type),
    big = ['sign', 'image', 'draw'].includes(type);
  return {
    id: uid(),
    type,
    page,
    x,
    y,
    w: square ? 20 : big ? 148 : 156,
    h: square ? 20 : big ? 56 : 24,
    value: square || type === 'highlight' ? '1' : '',
    role: '',
    label: '',
    size: 14,
    origin: 'manual',
    dirty: true,
  };
}
export function change(doc: Doc, m: Mark): Doc {
  const found = doc.marks.some(f => f.id === m.id);
  const marks = found
    ? doc.marks.map(f =>
        f.id === m.id
          ? m
          : m.native && f.native === m.native
          ? { ...f, value: m.value, dirty: m.dirty }
          : f,
      )
    : [...doc.marks, m];
  return { ...doc, marks, dismissed: [] };
}
export function fingerprint(d: Doc) {
  return (
    d.digest + '|' + d.pages.map(p => [p.w, p.h, p.rot].join(':')).join(',')
  );
}
export function fresh(d: Doc, kind: 'template' | 'draft', title: string): Doc {
  if (
    d.filled ||
    d.locked ||
    d.derived ||
    d.kind === 'completed' ||
    (d.fingerprint && fingerprint(d) !== d.fingerprint)
  )
    throw Error('UNSAFE');
  const time = Date.now();
  return {
    id: uid(),
    kind,
    source: d.source,
    original: d.original,
    digest: d.digest,
    title,
    page: 0,
    pages: d.pages.map(({ id, w, h, rot, index, text, hint }) => ({
      id,
      w,
      h,
      rot,
      index,
      text,
      hint,
    })),
    marks: d.marks.map(m => ({ ...m, id: uid(), value: '', dirty: false })),
    bytes: d.bytes,
    created: time,
    updated: time,
    fingerprint: fingerprint(d),
    version: d.version || 1,
  };
}
export function suspect(d: Doc) {
  return (
    d.filled ||
    d.derived ||
    d.locked ||
    d.pages.some(p =>
      /[\w.+-]+@[\w.-]+\.|\b\d{3}[- ]\d{2}[- ]\d{4}\b|\b(?:name|child|guardian|address|phone|dob|signature)\s*:\s*[A-Za-z0-9\u0600-\u06ff]{2,}/i.test(
        p.text + ' ' + (p.ocr || ''),
      ),
    )
  );
}
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[_:.*-]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
export function suggestion(m: Mark, p: Profile) {
  if (
    !m.role ||
    clean(m.role) !== clean(p.role) ||
    m.readonly ||
    !['text', 'date', 'initial'].includes(m.type)
  )
    return '';
  const label = clean(m.key || m.label);
  if (
    !label ||
    /ssn|passport|social security|tax id|identity|bank|national id|رقم الهوية/.test(
      label,
    )
  )
    return '';
  const hits = p.fields.filter(([k]) => clean(k) === label);
  return hits.length === 1 ? hits[0][1] : '';
}
export function range(text: string, count: number) {
  const pages: number[] = [];
  for (const part of text.split(',')) {
    if (!/^\s*\d+(\s*-\s*\d+)?\s*$/.test(part)) return [];
    const [a, b = a] = part.split('-').map(Number);
    if (a < 1 || b < a || b > count || pages.length + b - a >= 300) return [];
    for (let i = a; i <= b; i++) pages.push(i - 1);
  }
  return pages;
}
export const overlap = (a: Box, b: Box) => {
  const i =
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return i / (a.w * a.h + b.w * b.h - i || 1);
};
export function candidates(a: Analysis, page: number, existing: Mark[]) {
  const out: Mark[] = [];
  for (const l of a.lines) {
    const square = l.w <= 32 && Math.abs(l.h - l.w) < 5,
      rect = l.h >= 12 && l.h <= 46;
    if (!square && l.w < 48) continue;
    const box = {
      x: l.x,
      y: rect || square ? l.y : l.y - 22,
      w: l.w,
      h: rect || square ? l.h : 22,
    };
    if (
      box.y < 0 ||
      // A letter stem and its crossbar can form a tiny corner inside a word.
      (square &&
        a.labels.some(
          b =>
            box.x + box.w / 2 >= b.x &&
            box.x + box.w / 2 <= b.x + b.w &&
            box.y + box.h / 2 >= b.y &&
            box.y + box.h / 2 <= b.y + b.h,
        )) ||
      [...existing, ...out].some(m => m.page === page && overlap(m, box) > 0.28)
    )
      continue;
    const labels = a.labels
      .map(b => {
        const vert = Math.abs(b.y + b.h / 2 - box.y - box.h / 2);
        const dx = Math.min(
          Math.abs(box.x - b.x - b.w),
          Math.abs(b.x - box.x - box.w),
        );
        const above = box.y - b.y - b.h;
        const score = Math.min(
          vert < 18 &&
            dx < 114 &&
            (b.x + b.w <= box.x + 3 || b.x >= box.x + box.w - 3)
            ? dx + vert
            : Infinity,
          above >= -5 && above < 30 && Math.abs(box.x - b.x) < 45
            ? Math.abs(box.x - b.x) + above + 9
            : Infinity,
        );
        return { ...b, score };
      })
      .filter(b => Number.isFinite(b.score) && b.text.length < 65)
      .sort((x, y) => x.score - y.score);
    if (!labels[0] || (labels[1] && labels[1].score - labels[0].score < 3))
      continue;
    const label = labels[0].text.replace(/[_:]+$/, '').trim();
    // Exclude section headings and running headers next to separator rules.
    if (
      !label ||
      /^(section|instructions|please|part |page )/i.test(label) ||
      /\s[|•]\s|\b(checklist|instructions|overview)$/i.test(label)
    )
      continue;
    const type = square
      ? 'check'
      : /sign/i.test(label)
      ? 'sign'
      : /date|dob/i.test(label)
      ? 'date'
      : 'text';
    out.push({
      ...mark(type, page, box.x, box.y),
      ...box,
      value: '',
      label,
      role: label.match(/guardian|child|owner|driver|parent/i)?.[0] || '',
      origin: 'OCR',
      confidence: labels[0].score < 22 ? 0.93 : 0.65,
    });
  }
  // Detection ranks the longest lines first. Present the surviving boxes
  // in reading order so the user can work straight down the page.
  return out.sort((left, right) => left.y - right.y || left.x - right.x);
}
export function issues(d: Doc, ar: boolean) {
  const out: {
    id: string;
    page: number;
    message: string;
    field?: Mark;
    hard: boolean;
  }[] = [];
  const t = (e: string, a: string) => (ar ? a : e);
  for (const m of d.marks) {
    let message = '',
      hard = false;
    const v = m.value.trim(),
      p = d.pages[m.page];
    if (!v && m.required) {
      message = t('Required field', 'حقل مطلوب');
      hard = true;
    } else if (!v && ['date', 'sign'].includes(m.type))
      message = t('May need a date or signature', 'قد يلزم تاريخ أو توقيع');
    else if (
      v &&
      ((m.format === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) ||
        (m.format === 'number' && !/^[\d٠-٩ .+-]+$/.test(v)) ||
        (m.format === 'date' && !/^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(v)))
    ) {
      message = t('Check the format', 'تحقق من التنسيق');
      hard = true;
    } else if (
      m.x < 0 ||
      m.y < 0 ||
      m.x + m.w > p.w + 0.1 ||
      m.y + m.h > p.h + 0.1 ||
      (['text', 'initial', 'date'].includes(m.type) &&
        v.length * m.size * 0.52 >
          m.w * Math.max(1, Math.floor(m.h / (m.size * 1.4))))
    )
      message = t('Check text fit and edges', 'راجع حدود النص والصفحة');
    if (message) out.push({ id: m.id, page: m.page, message, field: m, hard });
  }
  d.pages.forEach((p, i) => {
    if (p.blank || p.hint)
      out.push({
        id: p.id,
        page: i,
        message: p.blank
          ? t('Possibly blank page', 'قد تكون الصفحة فارغة')
          : t('Check sharpness and glare', 'راجع الوضوح والانعكاس'),
        hard: false,
      });
    for (const [type, re] of [
      ['sign', /signature|توقيع/i],
      ['date', /\bdate\b|التاريخ/i],
    ] as const)
      if (
        re.test(p.text + ' ' + p.ocr) &&
        !d.marks.some(
          m => m.page === i && (m.type === type || re.test(m.label)),
        )
      )
        out.push({
          id: p.id + type,
          page: i,
          message:
            type === 'date'
              ? t('Date mentioned', 'راجع التاريخ')
              : t('Signature mentioned', 'راجع التوقيع'),
          hard: false,
        });
  });
  return out.filter(i => !d.dismissed?.includes(i.id));
}
