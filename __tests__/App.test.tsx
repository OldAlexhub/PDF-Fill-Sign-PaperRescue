import {
  candidates,
  change,
  Doc,
  fresh,
  issues,
  mark,
  Profile,
  range,
  suggestion,
} from '../src/model';
const input = {
  id: 'draft',
  kind: 'draft',
  digest: 'ab',
  pages: [{ w: 612, h: 792, rot: 0, text: '', id: 'p' }],
  marks: [],
  title: 'School',
  page: 0,
  source: 'blank',
} as unknown as Doc;
test('reusable template drops previous recipient, signature, marks and references', () => {
  const draft = {
    ...input,
    marks: [
      { ...mark('text', 0, 5, 6), value: 'Maya' },
      { ...mark('sign', 0, 4, 8), value: 'signature-A' },
      { ...mark('image', 0, 8, 8), value: 'photo-A' },
    ],
  };
  const template = fresh(draft, 'template', 'Blank');
  const child = fresh(template, 'draft', 'Second');
  expect(JSON.stringify(child)).not.toMatch(/Maya|signature-A|photo-A/);
  expect(child.marks.every(m => !m.value)).toBe(true);
  expect(() =>
    fresh({ ...template, digest: 'changed' }, 'draft', 'Bad'),
  ).toThrow();
  expect(() => fresh({ ...input, filled: true }, 'template', 'Bad')).toThrow();
});
test('range parsing rejects invalid, reversed or unbounded pages', () => {
  expect(range('1, 3-4', 4)).toEqual([0, 2, 3]);
  for (const v of ['3-1', '1-8', '0', '-1', '1.5', '2,', ''])
    expect(range(v, 4)).toEqual([]);
});
test('profile role, ambiguity, explicit field and sensitive keys', () => {
  const m = { ...mark('text', 0, 0, 0), label: 'Name', role: 'Guardian' };
  const p: Profile = {
    id: 'g',
    role: 'Guardian',
    category: 'person',
    kind: 'profile',
    name: 'Adult',
    fields: [['Name', 'Taylor']],
    updated: 1,
  };
  expect(suggestion(m, p)).toBe('Taylor');
  expect(suggestion(m, { ...p, role: 'Child' })).toBe('');
  expect(
    suggestion(m, { ...p, fields: [...p.fields, ['Name', 'Other']] }),
  ).toBe('');
  expect(suggestion({ ...m, type: 'sign' }, p)).toBe('');
  expect(
    suggestion({ ...m, label: 'SSN' }, { ...p, fields: [['SSN', 'secret']] }),
  ).toBe('');
});
test('required, malformed and clipped', () => {
  const m = { ...mark('text', 0, 32, 40), required: true, format: 'email' };
  for (const value of ['', 'bad', 'a'.repeat(100) + '@d.org'])
    expect(issues(change(input, { ...m, value }), false)).toHaveLength(1);
  expect(issues(change(input, { ...m, value: 'a@d.org' }), false)).toHaveLength(
    0,
  );
});
test('scanner skips heading rules and presents fields in page order', () => {
  const a = {
    labels: ['Fleet | Inspection checklist', 'Owner name', 'Driver name'].map(
      (text, i) => ({ text, x: 20, y: 60 * i + 18, w: 100, h: 12 }),
    ),
    lines: [2, 0, 1].map(i => ({ x: 20, y: 60 * i + 63, w: 200, h: 1 })),
    ocr: '',
    blank: false,
  };
  expect(candidates(a, 0, []).map(m => m.label)).toEqual([
    'Owner name',
    'Driver name',
  ]);
});
test('ambiguous labels and native duplicates abstain', () => {
  const b = { x: 45, y: 30, w: 40, h: 12, text: 'Name' };
  const a = {
    labels: [b],
    lines: [{ x: 45, y: 70, w: 140, h: 1 }],
    ocr: 'Name',
    blank: false,
  };
  expect(candidates(a, 0, [])).toHaveLength(1);
  expect(candidates({ ...a, labels: [b, b] }, 0, [])).toHaveLength(0);
  expect(candidates(a, 0, candidates(a, 0, []))).toHaveLength(0);
});
