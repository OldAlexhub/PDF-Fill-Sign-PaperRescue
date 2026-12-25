import React, { useState } from 'react';
import {
  View,
  ScrollView,
  Modal,
  Alert,
  KeyboardAvoidingView,
  useWindowDimensions,
  Clipboard,
  Pressable,
} from 'react-native';
import {
  Btn,
  T,
  Row,
  Card,
  Input,
  Strip,
  useUI,
  Icon,
  ScreenContainer,
} from './ui';
import {
  Doc,
  Profile,
  Mark,
  Signature,
  Kind,
  Settings,
  mark,
  change,
  uid,
  dateString,
  issues,
  Analysis,
  candidates,
  Photo,
} from './model';
import { Sheet, Pad, Thumb, Crop } from './Page';
import { call, Run } from './native';

type Props = {
  d: Doc;
  edit: (d: Doc) => void;
  profiles: Profile[];
  signatures: Signature[];
  saveSign: (s: Signature) => void;
  settings: Settings;
  run: Run;
  go: (s: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  focus?: Mark;
  template: () => void;
};
export function Editor({
  d,
  edit,
  profiles,
  signatures,
  saveSign,
  settings,
  run,
  go,
  undo,
  redo,
  canUndo,
  canRedo,
  focus,
  template,
}: Props) {
  const { c, t } = useUI(),
    [zoom, Z] = useState(1),
    [tool, select] = useState<Kind>('text'),
    [m, M] = useState<Mark | undefined>(focus),
    [mode, show] = useState(focus ? 'field' : ''),
    [q, Q] = useState(''),
    [person, P] = useState(''),
    [matches, found] = useState<Mark[]>([]),
    [remember, keep] = useState(false);
  const n = d.page,
    p = d.pages[n],
    profile = profiles.find(a => a.id === person);
  const kinds: [Kind, Icon, string][] = [
    ['text', 'text', t('Text', 'نص')],
    ['date', 'date', t('Date', 'تاريخ')],
    ['check', 'check', t('Check', 'صح')],
    ['sign', 'sign', t('Sign', 'توقيع')],
    ['initial', 'badge', t('Initials', 'أحرف')],
    ['cross', 'close', t('Cross', 'خطأ')],
    ['radio', 'radio', t('Radio', 'دائرة')],
    ['image', 'image', t('Image', 'صورة')],
    ['draw', 'edit', t('Draw', 'رسم')],
    ['highlight', 'highlight', t('Highlight', 'تمييز')],
  ];
  const label = (k: Kind) =>
    kinds.find(a => a[0] === k)?.[2] || t('Choice', 'اختيار');
  const page = (i: number) => {
    edit({ ...d, page: i });
    M(undefined);
    show('');
    Z(1);
  };
  const open = (f: Mark) => {
    if (f.readonly) {
      Alert.alert(t('Read-only field', 'حقل للقراءة فقط'));
      return;
    }
    if (f.page !== n) page(f.page);
    M({ ...f });
    P('');
    keep(false);
    show('field');
  };
  const tap = (x: number, y: number, f?: Mark) => {
    if (f) {
      open(f);
      return;
    }
    const a = mark(tool, n, x, y);
    a.w = Math.min(a.w, p.w);
    a.h = Math.min(a.h, p.h);
    a.x = Math.max(0, Math.min(x - 5, p.w - a.w));
    a.y = Math.max(0, Math.min(y - a.h / 2, p.h - a.h));
    if (tool === 'date') a.value = dateString(settings.date);
    if (['check', 'radio', 'cross', 'highlight'].includes(tool)) {
      edit(change(d, a));
      M(a);
    } else open(a);
  };
  const blank = d.marks.filter(f => !f.value && !f.readonly);
  const update = (part: Partial<Mark>) => m && M({ ...m, ...part });
  const commit = () => {
    if (!m) return;
    const apply = () => {
      if (remember && m.type === 'sign' && m.value)
        saveSign({
          kind: 'signature',
          id: uid(),
          updated: Date.now(),
          strokes: m.value,
        });
      edit(change(d, { ...m, dirty: true }));
      show('');
      select('text');
    };
    if (
      (m.type === 'sign' || m.type === 'draw') &&
      m.value &&
      !(JSON.parse(m.value) as number[][]).some(s => s.length >= 4)
    ) {
      Alert.alert(t('Draw a longer stroke', 'ارسم خطًا أطول'));
      return;
    }
    if (m.type === 'sign' && m.value)
      Alert.alert(
        t('Place this signature?', 'وضع هذا التوقيع؟'),
        t(
          'This is a drawn mark, not a certified digital signature.',
          'هذا توقيع مرسوم وليس توقيعًا رقميًا معتمدًا.',
        ),
        [
          { text: t('Cancel', 'إلغاء') },
          { text: t('Place signature', 'ضع التوقيع'), onPress: apply },
        ],
      );
    else apply();
  };
  function analyze() {
    run(async () => {
      const a =
        p.recognition || (await call<Analysis>('ocr', { doc: d, page: n }));
      found(candidates(a, n, d.marks));
      edit({
        ...d,
        pages: d.pages.map((b, i) =>
          i === n ? { ...b, ocr: a.ocr, blank: a.blank } : b,
        ),
      });
      show('ocr');
    });
  }
  const detected = p.recognition ? candidates(p.recognition, n, d.marks) : [];
  const existing = m && d.marks.some(f => f.id === m.id),
    ink = m && ['sign', 'draw'].includes(m.type),
    typed = m && ['text', 'initial', 'date'].includes(m.type);
  const { width, height, fontScale } = useWindowDimensions();
  const compact = height < 610 || fontScale > 1.25 || width < 355;
  const markButtons = kinds.map(([k, i, l]) => (
    <Btn
      key={k}
      small
      flex={!compact}
      i={i}
      l={l}
      kind={k === tool ? 'soft' : 'plain'}
      on={() => {
        select(k);
        M(undefined);
      }}
    />
  ));
  const commands: [Icon, string, () => void, boolean?][] = [
    [
      'undo',
      t('Undo', 'تراجع'),
      () => {
        M(undefined);
        undo();
      },
      !canUndo,
    ],
    [
      'redo',
      t('Redo', 'إعادة'),
      () => {
        M(undefined);
        redo();
      },
      !canRedo,
    ],
    [
      'list',
      t('Fields', 'الحقول') + ' ' + d.marks.length,
      () => show('fields'),
    ],
    [
      'next',
      t('Next blank', 'التالي'),
      () => open(blank.find(f => f.page >= n) || blank[0]),
      !blank.length,
    ],
    ['scan', t('Find fields', 'كشف الحقول'), analyze],
    ['template', t('Template', 'قالب'), template],
    [
      'search',
      t('Search', 'بحث'),
      () => {
        Q('');
        show('pages');
      },
    ],
    ['pages', t('Organize', 'تنظيم'), () => go('arrange')],
  ];
  const actions = commands.map(([i, l, on, disabled]) => (
    <Btn
      key={i}
      i={i}
      small
      flex={!compact}
      l={l}
      on={on}
      disabled={disabled}
    />
  ));
  const buttons = [...markButtons, ...actions];
  const tools = compact ? (
    <>
      <Strip>{markButtons}</Strip>
      <Strip>{actions}</Strip>
    </>
  ) : (
    <View style={{ backgroundColor: c.card }}>
      {[0, 6, 12].map(idx => (
        <Row
          key={idx}
          style={{
            gap: 0,
            paddingHorizontal: 3,
            borderTopWidth: idx === 12 ? 1 : 0,
            borderColor: c.line,
          }}
        >
          {buttons.slice(idx, idx + 6)}
        </Row>
      ))}
    </View>
  );
  return (
    <>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: 6 }}>
        <Btn
          l={t('Previous', 'السابق')}
          i="back"
          hide
          disabled={n === 0}
          on={() => page(n - 1)}
        />
        <Btn
          l={t('Page ', 'صفحة ') + (n + 1) + ' / ' + d.pages.length}
          on={() => {
            Q('');
            show('pages');
          }}
        />
        <Btn
          l={t('Next', 'التالي')}
          i="next"
          hide
          disabled={n === d.pages.length - 1}
          on={() => page(n + 1)}
        />
        <Btn
          l={t('Zoom out', 'تصغير')}
          i="minus"
          hide
          on={() => Z(Math.max(1, zoom - 0.5))}
        />
        <Btn l={Math.round(zoom * 100) + '%'} on={() => Z(1)} />
        <Btn
          l={t('Zoom in', 'تكبير')}
          i="zoom"
          hide
          on={() => Z(Math.min(5, zoom + 0.5))}
        />
      </Row>
      <Sheet
        source={d.source}
        page={p}
        n={n}
        marks={d.marks}
        selected={m?.id}
        onTap={d.locked ? undefined : tap}
        zoom={zoom}
        setZoom={Z}
        onMove={a => {
          edit(change(d, a));
          M(a);
        }}
      />
      {d.locked ? (
        <Card>
          <T>
            {t(
              'Read only. Signed, restricted and XFA files cannot be changed.',
              'للقراءة فقط. لا يمكن تعديل الملفات الموقعة أو المقيدة أو XFA.',
            )}
          </T>
        </Card>
      ) : (
        <>
          {m && existing ? (
            <Strip>
              <Btn l={t('Edit', 'تعديل')} i="edit" on={() => open(m)} />
              {!m.native && (
                <>
                  {(
                    [
                      [-1, 0, 'back'],
                      [1, 0, 'next'],
                      [0, -1, 'up'],
                      [0, 1, 'down'],
                    ] as [number, number, Icon][]
                  ).map(([x, y, i]) => (
                    <Btn
                      key={i}
                      i={i}
                      l={t('Move one point ', 'تحريك نقطة ') + i}
                      hide
                      on={() => {
                        const a = {
                          ...m,
                          x: Math.min(p.w - m.w, Math.max(0, m.x + x)),
                          y: Math.min(p.h - m.h, Math.max(0, m.y + y)),
                        };
                        M(a);
                        edit(change(d, a));
                      }}
                    />
                  ))}
                  {m.type !== 'sign' && (
                    <Btn
                      i="copy"
                      l={t('Duplicate', 'تكرار')}
                      on={() => {
                        const a = {
                          ...m,
                          id: uid(),
                          y: Math.min(p.h - m.h, m.y + m.h + 4),
                        };
                        M(a);
                        edit(change(d, a));
                      }}
                    />
                  )}
                  <Btn
                    i="delete"
                    kind="danger"
                    l={t('Delete', 'حذف')}
                    on={() => {
                      edit({ ...d, marks: d.marks.filter(f => f.id !== m.id) });
                      M(undefined);
                    }}
                  />
                </>
              )}
              <Btn
                i="close"
                l={t('Deselect', 'إلغاء التحديد')}
                on={() => M(undefined)}
              />
            </Strip>
          ) : detected.length > 0 ? (
            <Btn
              l={
                t('Review possible fields', 'مراجعة الحقول المحتملة') +
                ' (' +
                detected.length +
                ')'
              }
              kind="soft"
              i="review"
              on={analyze}
            />
          ) : (
            <View style={{ paddingVertical: 7, paddingHorizontal: 10 }}>
              <T center size={13} color={c.sub}>
                {t(
                  'Tap a field or tap the page to place ',
                  'اضغط حقلًا أو اضغط الصفحة لإضافة ',
                ) +
                  label(tool) +
                  t(' • Pinch to zoom', ' • باعد للتكبير')}
              </T>
            </View>
          )}
          {tools}
        </>
      )}
      <Modal
        visible={!!mode}
        onRequestClose={() => {
          show('');
          M(undefined);
        }}
        animationType="none"
      >
        <ScreenContainer>
          <Row style={{ paddingHorizontal: 12 }}>
            <Btn
              l={t('Cancel', 'إلغاء')}
              on={() => {
                show('');
                M(undefined);
              }}
            />
            <View style={{ flex: 1 }}>
              <T b size={17} center>
                {mode === 'pages'
                  ? t('Pages', 'الصفحات')
                  : mode === 'ocr'
                  ? t('Find fields', 'كشف الحقول')
                  : mode === 'fields'
                  ? t('Fields', 'الحقول')
                  : m
                  ? label(m.type)
                  : ''}
              </T>
            </View>
            {mode === 'field' ? (
              <Btn kind="primary" l={t('Apply', 'تطبيق')} on={commit} />
            ) : (
              <View style={{ width: 60 }} />
            )}
          </Row>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 16, gap: 12 }}
            >
              {mode === 'pages' && (
                <>
                  <Input
                    value={q}
                    onChangeText={Q}
                    placeholder={t(
                      'Search text or jump to a page',
                      'ابحث أو انتقل إلى صفحة',
                    )}
                  />
                  {d.pages
                    .map((a, i) => [i, a] as const)
                    .filter(
                      ([i, a]) =>
                        !q ||
                        String(i + 1) === q ||
                        (a.text + ' ' + a.ocr)
                          .toLowerCase()
                          .includes(q.toLowerCase()),
                    )
                    .map(([i, a]) => (
                      <Card key={a.id} on={() => page(i)}>
                        <Row>
                          <Thumb source={d.source} page={i} />
                          <View style={{ flex: 1 }}>
                            <T b>{t('Page ', 'صفحة ') + String(i + 1)}</T>
                            <T lines={2} color={c.sub}>
                              {a.ocr || a.text}
                            </T>
                          </View>
                        </Row>
                      </Card>
                    ))}
                </>
              )}
              {mode === 'fields' && (
                <>
                  <Btn
                    l={t(
                      'Recognize this page • Latin OCR',
                      'التعرّف على الصفحة • لاتيني فقط',
                    )}
                    i="scan"
                    kind="soft"
                    on={analyze}
                  />
                  {d.marks.map(f => (
                    <Card key={f.id} on={() => open(f)}>
                      <T b>
                        {(f.label || label(f.type)) + (f.required ? ' *' : '')}
                      </T>
                      <T color={c.sub}>
                        {t('Page ', 'صفحة ') +
                          (f.page + 1) +
                          ' · ' +
                          (f.role || label(f.type)) +
                          ' · ' +
                          (f.value ? t('Filled', 'معبأ') : t('Blank', 'فارغ'))}
                      </T>
                    </Card>
                  ))}
                </>
              )}
              {mode === 'ocr' && (
                <>
                  <T color={c.sub}>
                    {t(
                      'Latin OCR • Review each possible field. Nothing is added until you accept it.',
                      'التعرّف اللاتيني • راجع الحقول المقترحة قبل إضافتها.',
                    )}
                  </T>
                  {matches.map(f => (
                    <Card key={f.id}>
                      <Crop source={d.source} page={p} n={n} m={f} />
                      <T b>{f.label}</T>
                      <T>
                        {label(f.type) +
                          ' · OCR ' +
                          Math.round((f.confidence || 0) * 100) +
                          '%'}
                      </T>
                      <Row>
                        <Btn
                          l={t('Accept', 'قبول')}
                          on={() => {
                            edit(change(d, f));
                            found(matches.filter(a => a !== f));
                          }}
                        />
                        <Btn l={t('Edit', 'تعديل')} on={() => open(f)} />
                        <Btn
                          l={t('Skip', 'تخطي')}
                          on={() => found(matches.filter(a => a !== f))}
                        />
                      </Row>
                    </Card>
                  ))}
                  {!matches.length && (
                    <T b>
                      {t(
                        'No more suggestions. Tap the page to add a field.',
                        'لا اقتراحات إضافية. اضغط على الصفحة لإضافة حقل.',
                      )}
                    </T>
                  )}
                  <Btn
                    i="copy"
                    l={t('Copy recognized text', 'نسخ النص المقروء')}
                    disabled={!p.ocr}
                    on={() => Clipboard.setString(p.ocr || '')}
                  />
                  <T>{p.ocr}</T>
                </>
              )}
              {mode === 'field' && m && (
                <>
                  <T b size={18}>
                    {m.label || label(m.type)}
                  </T>
                  {typed ? (
                    <>
                      <Input
                        autoFocus
                        multiline
                        value={m.value}
                        onChangeText={value => update({ value })}
                        placeholder={t('Type here', 'اكتب هنا')}
                      />
                      {issues(change(d, m), settings.ar).some(
                        i => i.field?.id === m.id,
                      ) && (
                        <T color={c.amber}>
                          {t(
                            'Check format, size and margins before saving.',
                            'تحقق من التنسيق والحجم والهوامش.',
                          )}
                        </T>
                      )}
                      {profiles.length > 0 && (
                        <>
                          <T color={c.sub}>
                            {t(
                              'Quick fill • choose one profile',
                              'تعبئة سريعة • اختر ملفًا',
                            )}
                          </T>
                          <Row wrap>
                            {profiles
                              .filter(
                                a =>
                                  !m.role ||
                                  a.role.toLowerCase() === m.role.toLowerCase(),
                              )
                              .map(a => (
                                <Btn
                                  key={a.id}
                                  l={a.name}
                                  i="profile"
                                  kind={person === a.id ? 'primary' : 'soft'}
                                  on={() => P(a.id)}
                                />
                              ))}
                          </Row>
                          {profile &&
                            profile.fields.map(([key, value], i) => (
                              <Card
                                key={i}
                                on={() =>
                                  update({ value, role: profile.role, key })
                                }
                              >
                                <T b>{key}</T>
                                <T>{value}</T>
                              </Card>
                            ))}
                        </>
                      )}
                    </>
                  ) : ink ? (
                    <>
                      <T>
                        {t(
                          'Draw inside the box. Apply to confirm placement.',
                          'ارسم داخل المربع ثم أكّد الوضع.',
                        )}
                      </T>
                      <Pad value={m.value} set={value => update({ value })} />
                      <Btn
                        l={t('Clear', 'مسح')}
                        on={() => update({ value: '' })}
                      />
                      {m.type === 'sign' && (
                        <>
                          <Btn
                            i={remember ? 'check' : 'outline'}
                            l={t(
                              'Save signature on this device',
                              'حفظ التوقيع على هذا الجهاز',
                            )}
                            kind={remember ? 'soft' : 'plain'}
                            on={() => keep(!remember)}
                          />
                          {signatures.map((s, i) => (
                            <Btn
                              key={s.id}
                              l={
                                t(
                                  'Use saved signature ',
                                  'استخدام توقيع محفوظ ',
                                ) +
                                (i + 1)
                              }
                              on={() => update({ value: s.strokes })}
                            />
                          ))}
                        </>
                      )}
                    </>
                  ) : m.type === 'image' ? (
                    <Btn
                      i="photos"
                      l={
                        m.value
                          ? t('Replace photo', 'استبدال الصورة')
                          : t('Choose a photo', 'اختر صورة')
                      }
                      on={() =>
                        run(async () => {
                          const a = await call<Photo>('photo');
                          update({ value: a.ref, h: (m.w * a.h) / a.w });
                        })
                      }
                    />
                  ) : m.type === 'choice' ? (
                    <Row wrap>
                      {['', ...(m.options || [])].map(o => (
                        <Btn
                          key={o}
                          kind={o === m.value ? 'primary' : 'soft'}
                          l={o || t('Clear', 'مسح')}
                          on={() => update({ value: o })}
                        />
                      ))}
                    </Row>
                  ) : (
                    <Btn
                      l={
                        m.value
                          ? t('Clear mark', 'إزالة العلامة')
                          : t('Add mark', 'إضافة علامة')
                      }
                      kind="soft"
                      on={() => update({ value: m.value ? '' : m.on || '1' })}
                    />
                  )}
                  <Card>
                    <T b>{t('Appearance', 'المظهر')}</T>
                    {typed && (
                      <>
                        <Row>
                          <Btn
                            l="A−"
                            on={() => update({ size: Math.max(5, m.size - 1) })}
                          />
                          <T>{m.size} pt</T>
                          <Btn l="A+" on={() => update({ size: m.size + 1 })} />
                        </Row>
                        <Row wrap>
                          {(['left', 'center', 'right'] as const).map(
                            (a, i) => (
                              <Btn
                                key={a}
                                kind={m.align === a ? 'soft' : 'plain'}
                                l={t(
                                  ['Left', 'Center', 'Right'][i],
                                  ['يسار', 'وسط', 'يمين'][i],
                                )}
                                on={() => update({ align: a })}
                              />
                            ),
                          )}
                        </Row>
                      </>
                    )}
                    <Row>
                      {['#123D69', '#161616', '#00786B', '#AC302B'].map(
                        (color, i) => (
                          <Pressable
                            key={color}
                            accessibilityLabel={t(
                              ['Blue', 'Black', 'Teal', 'Red'][i],
                              ['أزرق', 'أسود', 'أخضر', 'أحمر'][i],
                            )}
                            onPress={() => update({ color })}
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: 24,
                              backgroundColor: color,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <T color="white">
                              {(m.color || '#123D69') === color ? '✓' : ''}
                            </T>
                          </Pressable>
                        ),
                      )}
                    </Row>
                    {!m.native && (
                      <Row wrap>
                        {(['w', 'h'] as const).map(k => (
                          <Row key={k}>
                            <Btn
                              l="−"
                              on={() => update({ [k]: Math.max(10, m[k] - 5) })}
                            />
                            <T>
                              {k === 'w'
                                ? t('Width', 'عرض')
                                : t('Height', 'ارتفاع')}{' '}
                              {Math.round(m[k])}
                            </T>
                            <Btn l="+" on={() => update({ [k]: m[k] + 5 })} />
                          </Row>
                        ))}
                      </Row>
                    )}
                  </Card>
                  <Card>
                    <T b>{t('Reusable field', 'حقل قابل لإعادة الاستخدام')}</T>
                    <Input
                      placeholder={t('Label', 'التسمية')}
                      value={m.label}
                      onChangeText={labelText => update({ label: labelText })}
                    />
                    <Input
                      placeholder={t(
                        'Role, e.g. Guardian',
                        'الدور مثل ولي الأمر',
                      )}
                      value={m.role}
                      onChangeText={role => update({ role })}
                    />
                    <Input
                      placeholder={t('Profile field key', 'مفتاح حقل الملف')}
                      value={m.key || ''}
                      onChangeText={key => update({ key })}
                    />
                    <Btn
                      l={
                        m.required
                          ? t('Required', 'مطلوب')
                          : t('Optional', 'اختياري')
                      }
                      kind="soft"
                      on={() => update({ required: !m.required })}
                    />
                    <Row wrap>
                      {['', 'date', 'email', 'number'].map((format, i) => (
                        <Btn
                          key={format}
                          l={t(
                            ['Any', 'Date', 'Email', 'Number'][i],
                            ['أي', 'تاريخ', 'بريد', 'رقم'][i],
                          )}
                          kind={(m.format || '') === format ? 'soft' : 'plain'}
                          on={() => update({ format })}
                        />
                      ))}
                    </Row>
                  </Card>
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </ScreenContainer>
      </Modal>
    </>
  );
}
