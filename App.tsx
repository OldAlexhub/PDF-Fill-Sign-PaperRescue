import React, { useState, useEffect, useRef } from 'react';
import {
  Alert,
  BackHandler,
  DeviceEventEmitter,
  ScrollView,
  View,
  useColorScheme,
  useWindowDimensions,
  ActivityIndicator,
  KeyboardAvoidingView,
  AppState,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  T,
  Btn,
  Card,
  Row,
  Input,
  Brand,
  Glyph,
  ScreenContainer,
  SafeBottomBar,
  SafeAdContainer,
  light,
  dark,
  UI,
  Icon,
} from './src/ui';
import {
  Doc,
  Entry,
  Profile,
  Settings,
  Signature,
  Result,
  Photo,
  Mark,
  defaults,
  bytes,
  issues,
  suspect,
  fresh,
} from './src/model';
import { call, Run } from './src/native';
import Home from './src/Home';
import { Editor } from './src/Editor';
import { People, Reuse } from './src/People';
import { Library, Recent } from './src/Library';
import { Options, Scan, Arrange } from './src/Tools';
import { Sheet } from './src/Page';
type Status = { locked: boolean; pending: boolean; privacy: boolean };
function Desk() {
  const [dragging, drag] = useState(false);
  const [screen, S] = useState('home'),
    [entries, E] = useState<Entry[]>([]),
    [ready, R] = useState(false),
    [locked, L] = useState(false),
    [busy, B] = useState(false),
    [progress, G] = useState(0);
  const [active, A] = useState(''),
    [focus, H] = useState<Mark>(),
    [photos, F] = useState<Photo[]>([]),
    [selected, D] = useState<Doc[]>([]),
    [result, U] = useState<Result>(),
    [saved, V] = useState(''),
    [answer, X] = useState(''),
    [zoom, Z] = useState(1),
    [num, N] = useState(0),
    [cache, C] = useState(0);
  const [privacy, Y] = useState(false),
    [height, J] = useState(0),
    [update, K] = useState(0),
    [background, W] = useState(false);
  const history = useRef<string[]>([]),
    past = useRef<Doc[]>([]),
    future = useRef<Doc[]>([]),
    doing = useRef(false);
  const [version, bump] = useState(0);
  const settings =
    entries.find((a): a is Settings => a.kind === 'settings') || defaults;
  const ar = settings.ar,
    t = (en: string, arabic: string) => (ar ? arabic : en);
  const scheme = useColorScheme(),
    c =
      (settings.theme === 'auto' ? scheme : settings.theme) === 'dark'
        ? dark
        : light;
  const docs = entries.filter((a): a is Doc =>
      ['draft', 'template', 'completed'].includes(a.kind),
    ),
    available = docs.filter(a => a.kind === 'draft' && !a.locked && !a.trash);
  const profiles = entries.filter((a): a is Profile => a.kind === 'profile'),
    signatures = entries.filter((a): a is Signature => a.kind === 'signature');
  const d = docs.find(a => a.id === active)!;
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = Math.min(900, windowWidth - insets.left - insets.right);
  const main = ['home', 'library', 'tools', 'people'].includes(screen);
  const browsing =
    ready &&
    !locked &&
    !background &&
    !busy &&
    ['home', 'library', 'tools'].includes(screen);
  const titles: Record<string, string> = {
    home: t('Home', 'الرئيسية'),
    library: t('Library', 'المكتبة'),
    tools: t('Tools', 'الأدوات'),
    people: t('Profiles', 'الملفات'),
    settings: t('Settings', 'الإعدادات'),
    template: t('Templates', 'القوالب'),
    reuse: t('Use template', 'استخدام قالب'),
    scan: t('Scan preview', 'معاينة المسح'),
    editor: d?.title || '',
    review: t('Review', 'مراجعة'),
    options: t('Save a copy', 'حفظ نسخة'),
    preview: t('Export preview', 'معاينة التصدير'),
    arrange: t('Organize pages', 'تنظيم الصفحات'),
    password: t('Unlock PDF', 'فتح المستند'),
    trash: t('Trash', 'المهملات'),
    help: t('Help & privacy', 'المساعدة والخصوصية'),
  };
  function go(to: string, reset = false) {
    if (reset || ['home', 'library', 'people', 'tools'].includes(to))
      history.current = [];
    else if (to !== screen) history.current.push(screen);
    S(to);
    X('');
    H(undefined);
    bump(v => v + 1);
  }
  function back() {
    if (busy) {
      call('cancel');
      return true;
    }
    if (locked) return false;
    if (screen === 'home') return false;
    if (screen === 'password') call('forget');
    S(history.current.pop() || 'home');
    X('');
    H(undefined);
    bump(v => v + 1);
    return true;
  }
  function failure(e: unknown) {
    const code = (e as { code?: string })?.code;
    if (code === 'CANCEL') return;
    if (code === 'PASSWORD') {
      X('');
      if (screen === 'password')
        Alert.alert(t('Incorrect password', 'كلمة مرور غير صحيحة'));
      else go('password');
      return;
    }
    if (code === 'LOCKED') {
      L(true);
      return;
    }
    const msg: Record<string, string> = {
      SIZE: t(
        'This file exceeds the safe processing limit. Try a smaller copy.',
        'الملف كبير جدًا. جرّب نسخة أصغر.',
      ),
      KEY: t(
        'Device key unavailable. Your local files have been kept.',
        'مفتاح الجهاز غير متاح. تم الاحتفاظ بالملفات.',
      ),
      CORNERS: t(
        'Move the handles to four separate corners in order.',
        'رتّب النقاط على الزوايا الأربع.',
      ),
      CREDENTIAL: t(
        'Set up a screen lock in Android first.',
        'فعّل قفل الشاشة في أندرويد أولًا.',
      ),
      ACCESS: t(
        'Access lost. Choose the file again.',
        'انتهى الإذن. اختر الملف مجددًا.',
      ),
      OVERFLOW: t(
        'A field does not fit. Resize it or move it inside the page.',
        'غيّر حجم الحقل أو انقله إلى داخل الصفحة.',
      ),
      VERIFY: t(
        'Could not verify the saved copy. Check the destination.',
        'تعذر التحقق من النسخة. تحقق من الوجهة.',
      ),
      RESTRICTED: t(
        'File permissions prevent editing this document.',
        'صلاحيات الملف تمنع التعديل.',
      ),
      SPACE: t(
        'Storage is full. Free space and retry.',
        'التخزين ممتلئ. أفرغ مساحة وأعد المحاولة.',
      ),
    };
    Alert.alert(
      t('Could not finish', 'تعذر الإكمال'),
      msg[code || ''] ||
        t(
          'Check file format, permissions and free space, then try again. The original is unchanged.',
          'تحقق من النوع والأذونات والمساحة وأعد المحاولة. لم يتغير الأصل.',
        ),
    );
  }
  const run: Run = (task, show = true) => {
    if (doing.current) return;
    doing.current = true;
    G(0);
    B(show);
    task()
      .catch(failure)
      .finally(() => {
        doing.current = false;
        B(false);
      });
  };
  function put(a: Entry) {
    const data =
      'pages' in a
        ? { ...a, updated: Date.now(), revision: (a.revision || 0) + 1 }
        : a;
    E(list => [data, ...list.filter(f => f.id !== data.id)]);
    call('store', data).catch(failure);
  }
  function erase(id: string) {
    Alert.alert(
      id === '*'
        ? t('Delete all local data?', 'حذف كل البيانات المحلية؟')
        : t('Delete permanently?', 'الحذف نهائيًا؟'),
      t(
        'This cannot be undone. Files saved outside PaperRescue will remain.',
        'لن تتمكن من التراجع. تبقى النسخ الخارجية.',
      ),
      [
        { text: t('Cancel', 'إلغاء') },
        {
          text: t('Delete', 'حذف'),
          style: 'destructive',
          onPress: () =>
            run(async () => {
              await call('erase', { id });
              E(list => (id === '*' ? [] : list.filter(a => a.id !== id)));
              if (id === '*') {
                F([]);
                D([]);
                U(undefined);
                A('');
                go('home');
              }
            }),
        },
      ],
    );
  }
  function edit(a: Doc) {
    if (a.marks !== d.marks || a.pages !== d.pages) {
      past.current = [...past.current.slice(-39), d];
      future.current = [];
    }
    put(a);
  }
  function open(a: Doc) {
    A(a.id);
    past.current = [];
    future.current = [];
    if (a.kind === 'completed' && a.result) {
      U(a.result);
      Z(1);
      N(0);
      V('history');
      go('preview');
    } else go(a.kind === 'template' ? 'reuse' : 'editor');
  }
  function finish(a: Doc) {
    put(a);
    open(a);
  }
  function receive(v: Photo | Doc) {
    if ('ref' in v) {
      F([v]);
      go('scan');
    } else finish(v);
  }
  function add(camera: boolean, replace?: number) {
    run(async () => {
      const a = await call<Photo>(camera ? 'camera' : 'photo', { ar });
      if (screen === 'scan')
        F(
          replace === undefined
            ? [...photos, a]
            : photos.map((b, i) => (i === replace ? a : b)),
        );
      else receive(a);
    });
  }
  function action(to: string) {
    if (to === 'open') run(async () => receive(await call<Doc>('pick')));
    else if (to === 'scan' || to === 'photos') add(to === 'scan');
    else go(to);
  }
  function setup() {
    run(async () => {
      const status = await call<Status>('status');
      L(status.locked);
      if (status.locked) return;
      E(await call<Entry[]>('load'));
      R(true);
      Y(status.privacy);
      await call('start');
      if (status.pending) receive(await call<Doc | Photo>('incoming'));
    });
  }
  const mount = useRef(false);
  useEffect(() => {
    if (!mount.current) {
      mount.current = true;
      setup();
    }
  });
  useEffect(() => {
    const events = [
      BackHandler.addEventListener('hardwareBackPress', back),
      DeviceEventEmitter.addListener('locked', () => L(true)),
      DeviceEventEmitter.addListener('progress', (value: number) => G(value)),
      DeviceEventEmitter.addListener('placement', () => K(a => a + 1)),
      DeviceEventEmitter.addListener('incoming', () => {
        if (ready && !locked)
          run(async () => receive(await call<Doc | Photo>('incoming')));
      }),
      AppState.addEventListener('change', state => W(state !== 'active')),
    ];
    return () => events.forEach(a => a.remove());
  });
  useEffect(() => {
    let alive = true;
    if (browsing) {
      call<number>('height', { width })
        .then(h => {
          if (alive) J(h);
        })
        .catch(() => J(0));
    } else J(0);
    call<Status>('status')
      .then(s => Y(s.privacy))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [browsing, width, update]);
  useEffect(() => {
    if (screen === 'settings')
      call<number>('cache')
        .then(C)
        .catch(() => {});
  }, [screen]);
  function config(p: Partial<Settings>) {
    const a = { ...settings, ...p };
    put(a);
    call('security', a).catch(failure);
  }
  function template() {
    if (suspect(d)) {
      Alert.alert(
        t('Choose a blank original', 'اختر أصلًا فارغًا'),
        t(
          'This file may contain existing answers or fixed edits. Open an unused form to make a template.',
          'قد يحتوي الملف على إجابات سابقة. اختر نموذجًا فارغًا.',
        ),
      );
      return;
    }
    Alert.alert(
      t('Is the original completely blank?', 'هل الأصل فارغ تمامًا؟'),
      t(
        'Added answers, photos and signatures will be removed. Printed and scanned details remain. Detection can miss personal data. Use only a genuinely blank original.',
        'ستحذف الإجابات والتوقيعات والصور المضافة. يبقى المحتوى المطبوع والممسوح. قد لا نكتشف كل البيانات. استخدم أصلًا فارغًا فقط.',
      ),
      [
        { text: t('Cancel', 'إلغاء') },
        {
          text: t('Confirm blank', 'تأكيد الفراغ'),
          onPress: () => {
            put(fresh(d, 'template', d.title));
            go('template');
          },
        },
      ],
    );
  }
  function merge(a: Doc[]) {
    D(a);
    go('arrange');
  }
  function preview(r: Result) {
    N(0);
    Z(1);
    U(r);
    V('');
    go('preview');
  }
  function save(r: Result) {
    run(async () => {
      const state = await call<string>('save', r);
      V(state);
      if (state === 'verified') {
        put({
          ...d,
          kind: 'completed',
          id: r.id,
          result: r,
          source: r.preview || d.source,
          marks: [],
          title: r.name || d.title,
          bytes: r.bytes,
          page: 0,
          created: Date.now(),
          derived: true,
        });
      } else
        Alert.alert(
          t('Saved but unverified', 'حُفظ دون تحقق'),
          t(
            'The provider did not allow a read-back. Check the file before relying on it.',
            'لم يسمح المزود بالتحقق. افحص النسخة.',
          ),
        );
    });
  }
  const err = d ? issues(d, ar) : [];
  const recent = docs
    .filter(a => !a.trash && a.kind !== 'template')
    .slice(0, 4);
  function content() {
    switch (screen) {
      case 'home':
        return (
          <Home go={action}>
            {recent.length
              ? recent.map(a => (
                  <Recent key={a.id} d={a} mask={settings.mask} open={open} />
                ))
              : null}
          </Home>
        );
      case 'library':
      case 'template':
      case 'trash':
        return (
          <Library
            docs={docs}
            open={open}
            put={put}
            mask={settings.mask}
            erase={erase}
            merge={merge}
            templates={screen === 'template'}
            trash={screen === 'trash'}
          />
        );
      case 'people':
        return <People profiles={profiles} put={put} erase={erase} />;
      case 'reuse':
        return (
          <Reuse
            profiles={profiles}
            base={d}
            create={list => {
              list.forEach(put);
              open(list[0]);
            }}
          />
        );
      case 'scan':
        return (
          <Scan
            drag={drag}
            photos={photos}
            set={F}
            add={add}
            run={run}
            finish={finish}
          />
        );
      case 'arrange':
        return (
          <Arrange
            all={available}
            docs={selected.length ? selected : [d]}
            run={run}
            finish={finish}
          />
        );
      case 'password':
        return (
          <>
            <Input
              placeholder={t('Authorized password', 'كلمة المرور')}
              value={answer}
              secureTextEntry
              onChangeText={X}
            />
            <Btn
              l={t('Unlock', 'فتح')}
              kind="primary"
              on={() =>
                run(async () => {
                  const a = await call<Doc>('password', { password: answer });
                  history.current.pop();
                  finish(a);
                })
              }
            />
          </>
        );
      case 'tools':
        return (
          <>
            <T color={c.sub}>
              {t(
                'Choose a document below or open a new one. Every tool creates a separate copy.',
                'اختر مستندًا أو افتح آخر. كل أداة تنشئ نسخة منفصلة.',
              )}
            </T>
            <Row>
              <Btn
                flex
                kind="primary"
                l={t('Open PDF', 'فتح PDF')}
                i="folder"
                on={() => action('open')}
              />
              <Btn
                flex
                kind="soft"
                l={t('Photos to PDF', 'صور إلى PDF')}
                i="photos"
                on={() => add(false)}
              />
            </Row>
            <Card on={() => go('library')}>
              <Row>
                <Glyph i="layers" />
                <T b>{t('Combine documents', 'دمج المستندات')}</T>
              </Row>
              <T color={c.sub}>
                {t(
                  'Select drafts in Library, then choose Combine selected.',
                  'حدد المسودات في المكتبة ثم اختر دمج المحدد.',
                )}
              </T>
            </Card>
            {available.map(a => (
              <Card key={a.id}>
                <T b>{a.title}</T>
                <Btn
                  i="pages"
                  kind="soft"
                  l={t(
                    'Split, insert, rotate or reorder',
                    'تقسيم أو إدراج أو تدوير أو ترتيب',
                  )}
                  on={() => {
                    A(a.id);
                    merge([a]);
                  }}
                />
                <Btn
                  i="download"
                  l={t('Compress, protect or convert', 'ضغط أو حماية أو تحويل')}
                  on={() => {
                    A(a.id);
                    go('options');
                  }}
                />
              </Card>
            ))}
          </>
        );
      case 'review':
        return (
          <>
            <Card style={{ backgroundColor: err.length ? c.warning : c.wash }}>
              <Row>
                <Glyph
                  i={err.length ? 'warn' : 'good'}
                  color={err.length ? c.amber : c.accent}
                />
                <T b size={18}>
                  {err.length
                    ? err.length + t(' items to review', ' عناصر للمراجعة')
                    : t('No issues detected', 'لم تُكتشف مشكلات')}
                </T>
              </Row>
              <T>
                {t(
                  'These checks can miss details. Inspect every page before sharing.',
                  'قد تفوت الفحوصات بعض التفاصيل. راجع كل صفحة قبل المشاركة.',
                )}
              </T>
            </Card>
            {err.map(a => (
              <Card
                key={a.id}
                on={() => {
                  put({ ...d, page: a.page });
                  go('editor');
                  H(a.field);
                }}
              >
                <T size={13} color={c.amber} b>
                  {(a.hard
                    ? t('Field rule', 'قاعدة الحقل')
                    : t('Suggestion', 'اقتراح')) +
                    ' · ' +
                    t('Page ', 'صفحة ') +
                    (a.page + 1)}
                </T>
                <T b>{a.message}</T>
                <T>{a.field?.label}</T>
                <Row>
                  <Btn
                    l={t('Go to page', 'انتقل للصفحة')}
                    i="edit"
                    on={() => {
                      put({ ...d, page: a.page });
                      go('editor');
                      H(a.field);
                    }}
                  />
                  <Btn
                    l={t('Dismiss', 'تجاهل')}
                    on={() =>
                      put({ ...d, dismissed: [...(d.dismissed || []), a.id] })
                    }
                  />
                </Row>
              </Card>
            ))}
            <T b>{t('Pages', 'الصفحات')}</T>
            {d.pages.map((p, i) => (
              <Card
                key={p.id}
                on={() => {
                  put({ ...d, page: i });
                  go('editor');
                }}
              >
                <Row>
                  <Glyph i="pdf" />
                  <T>
                    {t('Page ', 'صفحة ') +
                      (i + 1) +
                      ' · ' +
                      d.marks.filter(m => m.page === i && m.value).length +
                      t(' filled', ' معبأة')}
                  </T>
                </Row>
              </Card>
            ))}
          </>
        );
      case 'options':
        return (
          <Options
            d={d}
            editable={settings.editable}
            run={run}
            finish={preview}
          />
        );
      case 'settings':
        return (
          <>
            <Card>
              <T b size={17}>
                {t('Appearance', 'المظهر')}
              </T>
              <Row wrap>
                {['auto', 'light', 'dark'].map((theme, i) => (
                  <Btn
                    key={theme}
                    l={t(
                      ['System', 'Light', 'Dark'][i],
                      ['النظام', 'فاتح', 'داكن'][i],
                    )}
                    on={() => config({ theme })}
                    kind={settings.theme === theme ? 'soft' : 'plain'}
                  />
                ))}
              </Row>
              <Row>
                <Btn
                  l="English"
                  kind={!ar ? 'soft' : 'plain'}
                  on={() => config({ ar: false })}
                />
                <Btn
                  l="العربية"
                  kind={ar ? 'soft' : 'plain'}
                  on={() => config({ ar: true })}
                />
              </Row>
            </Card>
            <Card>
              <T b>{t('Dates and export', 'التاريخ والتصدير')}</T>
              <Row wrap>
                {['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'].map(date => (
                  <Btn
                    key={date}
                    l={date}
                    kind={settings.date === date ? 'soft' : 'plain'}
                    on={() => config({ date })}
                  />
                ))}
              </Row>
              <Btn
                l={
                  settings.editable
                    ? t('Default • Editable PDF', 'افتراضي • قابل للتعبئة')
                    : t('Default • Flattened PDF', 'افتراضي • ثابت')
                }
                i="pdf"
                kind="soft"
                on={() => config({ editable: !settings.editable })}
              />
            </Card>
            <Card>
              <T b>{t('Privacy and security', 'الخصوصية والأمان')}</T>
              {(['lock', 'secure', 'mask'] as const).map((key, i) => (
                <Btn
                  key={key}
                  i={settings[key] ? 'check' : 'outline'}
                  l={t(
                    [
                      'Device credential lock',
                      'Protect screen and recents',
                      'Hide recent details',
                    ][i],
                    [
                      'قفل برمز الجهاز',
                      'حماية الشاشة والتطبيقات الأخيرة',
                      'إخفاء التفاصيل',
                    ][i],
                  )}
                  on={() =>
                    key === 'lock'
                      ? run(async () => {
                          await call('auth');
                          config({ lock: !settings.lock });
                        }, false)
                      : config({ [key]: !settings[key] })
                  }
                />
              ))}
              {settings.lock && (
                <Row wrap>
                  {[0, 60000, 300000].map((timeout, i) => (
                    <Btn
                      key={timeout}
                      l={t(
                        ['Immediately', '1 minute', '5 minutes'][i],
                        ['فوري', 'دقيقة', '٥ دقائق'][i],
                      )}
                      kind={settings.timeout === timeout ? 'soft' : 'plain'}
                      on={() => config({ timeout })}
                    />
                  ))}
                </Row>
              )}
              {privacy && (
                <Btn
                  l={t('Ad privacy choices', 'خيارات خصوصية الإعلانات')}
                  on={() =>
                    run(async () => {
                      await call('privacy');
                    }, false)
                  }
                />
              )}
            </Card>
            <Card>
              <Btn
                i="people"
                l={t('Manage profiles', 'إدارة الملفات')}
                on={() => go('people')}
              />
              <T b>
                {t('Saved signatures', 'التوقيعات المحفوظة')} (
                {signatures.length})
              </T>
              {signatures.map((a, i) => (
                <Btn
                  key={a.id}
                  l={t('Delete signature ', 'حذف التوقيع ') + (i + 1)}
                  kind="danger"
                  on={() => erase(a.id)}
                />
              ))}
              <Btn
                i="delete"
                l={t('Trash', 'المهملات')}
                on={() => go('trash')}
              />
              <Btn
                l={t('Clear cache', 'مسح المؤقت') + ' · ' + bytes(cache)}
                on={() =>
                  run(async () => {
                    await call('clean');
                    C(0);
                  })
                }
              />
              <Btn
                kind="danger"
                l={t('Delete all local data', 'حذف كل البيانات المحلية')}
                on={() => erase('*')}
              />
            </Card>
            <Btn
              l={t(
                'Help, privacy policy and licenses',
                'المساعدة والخصوصية والتراخيص',
              )}
              on={() => go('help')}
            />
            <T center color={c.sub}>
              Old Alex Hub, LLC · 1.0.0
            </T>
          </>
        );
      case 'help':
        return (
          <>
            <T b>{t('Editing a PDF', 'تحرير PDF')}</T>
            <T>
              {t(
                'Tap a field to fill it. Tap elsewhere to add text or the selected mark. Drag a selected mark or use the arrows. Embedded page text stays unchanged. Drawn signatures are visual marks. Highlighting cannot redact data. Latin OCR only.',
                'اضغط حقلًا لملئه أو موضعًا لإضافة نص أو علامة. اسحب العلامة المحددة أو استخدم الأسهم. لا يتغير النص الأصلي. التوقيع مرسوم والتظليل لا يحذف البيانات. التعرف الضوئي لاتيني فقط.',
              )}
            </T>
            <T b>
              {t(
                'Privacy policy • December 24, 2026',
                'سياسة الخصوصية • ٢٤ ديسمبر ٢٠٢٦',
              )}
            </T>
            <T>
              {t(
                'Old Alex Hub, LLC stores documents, profiles and optional signatures locally with Android Keystore encryption. Temporary previews and shared files use private cache. With camera permission, Auto captures steady pages on your device. You can switch to manual capture or pick photos. Delete local data in Settings. External copies and files shared with other apps remain.',
                'تخزن Old Alex Hub, LLC المستندات والملفات والتوقيعات الاختيارية محليًا بتشفير Android Keystore. تستخدم المعاينات وملفات المشاركة ذاكرة خاصة مؤقتة. بعد إذنك تلتقط الكاميرا الصفحات الثابتة تلقائيًا على جهازك. يمكنك التصوير يدويًا أو اختيار صور. احذف البيانات من الإعدادات. تبقى النسخ الخارجية والمشاركة.',
              )}
            </T>
            <T>
              {t(
                'The public app is free and supported by Google ads. Google may process identifiers, IP-based approximate location, ad interactions and diagnostics. We do not supply your documents or profile data for ads. Where required, change consent in Settings. This app is for a general audience and is not directed at children.',
                'التطبيق العام مجاني بتمويل إعلانات Google. قد تعالج Google المعرّفات والموقع التقريبي من عنوان الشبكة والتفاعل والتشخيص. لا نزودها بمستنداتك أو ملفاتك للإعلانات. غيّر الموافقة من الإعدادات حيث يلزم. التطبيق للجمهور العام وغير موجه للأطفال.',
              )}
            </T>
            <T>info@oldalexhub.com</T>
            <T b>{t('Licenses', 'التراخيص')}</T>
            <T>
              React Native · MIT{'\n'}PDFBox Android, Material Icons · Apache
              2.0{'\n'}Noto Sans Arabic · OFL 1.1{'\n'}Bouncy Castle · MIT{'\n'}
              Google ML Kit · Google APIs
            </T>
          </>
        );
      default:
        return null;
    }
  }
  const nav = (
    <Row style={{ paddingHorizontal: 6, paddingTop: 4, gap: 0 }}>
      {(['home', 'library', 'tools', 'people'] as Icon[]).map(i => (
        <Btn
          flex
          key={i}
          small
          l={titles[i]}
          i={i}
          kind={screen === i ? 'soft' : 'plain'}
          on={() => go(i)}
        />
      ))}
    </Row>
  );
  return (
    <UI.Provider value={{ c, t, ar }}>
      <ScreenContainer>
        {locked || !ready || (background && settings.lock) ? (
          <View
            style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 20 }}
          >
            <Brand />
            {locked ? (
              <Btn
                kind="primary"
                i="lock"
                l={t('Unlock workspace', 'فتح مساحة العمل')}
                on={() => {
                  call('auth').then(setup).catch(failure);
                }}
              />
            ) : !busy && !background ? (
              <Btn l={t('Retry', 'إعادة المحاولة')} on={setup} />
            ) : (
              <ActivityIndicator />
            )}
          </View>
        ) : (
          <>
            <Row style={{ minHeight: 60, paddingHorizontal: 10, gap: 4 }}>
              {screen === 'home' ? (
                <View style={{ flex: 1, paddingStart: 7 }}>
                  <Brand />
                </View>
              ) : (
                <>
                  <Btn l={t('Back', 'رجوع')} i="back" hide on={back} />
                  <View style={{ flex: 1 }}>
                    <T lines={1} b size={screen === 'editor' ? 17 : 20}>
                      {titles[screen]}
                    </T>
                  </View>
                </>
              )}
              {main && (
                <Btn
                  i="settings"
                  l={titles.settings}
                  small
                  on={() => go('settings')}
                />
              )}
              {screen === 'editor' && !d.locked && (
                <Btn
                  i="review"
                  kind="primary"
                  l={t('Review', 'مراجعة')}
                  on={() => go('review')}
                />
              )}
            </Row>
            {screen === 'editor' ? (
              <Editor
                key={version}
                d={d}
                edit={edit}
                profiles={profiles}
                signatures={signatures}
                saveSign={put}
                settings={settings}
                run={run}
                go={s => (s === 'arrange' ? merge([d]) : go(s))}
                undo={() => {
                  future.current.push(d);
                  put(past.current.pop()!);
                }}
                redo={() => {
                  past.current.push(d);
                  put(future.current.pop()!);
                }}
                canUndo={!!past.current.length}
                canRedo={!!future.current.length}
                focus={focus}
                template={template}
              />
            ) : screen === 'preview' && result ? (
              <>
                <View style={{ paddingHorizontal: 16, gap: 4 }}>
                  <T lines={1} b>
                    {result.name}
                  </T>
                  <T color={c.sub}>
                    {bytes(result.before)} → {bytes(result.bytes)}{' '}
                    {result.protected
                      ? ' • ' + t('Password protected', 'محمي بكلمة مرور')
                      : ''}
                  </T>
                  {result.target && (
                    <T
                      color={result.target < result.bytes ? c.amber : c.accent}
                    >
                      {result.target < result.bytes
                        ? t(
                            'Target missed • best attempt shown',
                            'لم يتحقق الهدف • أفضل محاولة',
                          )
                        : t('Target reached', 'تحقق الهدف')}
                    </T>
                  )}
                  {!!saved && (
                    <T color={c.accent} b>
                      {saved === 'uncertain'
                        ? t('Check the saved copy', 'تحقق من النسخة')
                        : t('Saved copy', 'نسخة محفوظة')}
                    </T>
                  )}
                </View>
                <Sheet
                  source={result.preview || result.file}
                  page={d.pages[num] || d.pages[0]}
                  n={num}
                  zoom={zoom}
                  setZoom={Z}
                  image={result.ext !== 'pdf'}
                />
                {result.ext === 'pdf' && (
                  <Row style={{ justifyContent: 'center' }}>
                    <Btn
                      l={t('Previous', 'السابق')}
                      i="back"
                      disabled={!num}
                      on={() => N(num - 1)}
                    />
                    <T>
                      {num + 1} / {d.pages.length}
                    </T>
                    <Btn
                      l={t('Next', 'التالي')}
                      i="next"
                      disabled={num + 1 >= d.pages.length}
                      on={() => N(num + 1)}
                    />
                  </Row>
                )}
                <Row style={{ justifyContent: 'center' }}>
                  <Btn
                    i="share"
                    l={t('Share', 'مشاركة')}
                    on={() =>
                      run(async () => {
                        await call('share', result);
                      }, false)
                    }
                  />
                  {!result.protected && result.ext === 'pdf' && (
                    <Btn
                      i="print"
                      l={t('Print', 'طباعة')}
                      on={() =>
                        run(async () => {
                          await call('print', result);
                        }, false)
                      }
                    />
                  )}
                </Row>
              </>
            ) : (
              <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
                <ScrollView
                  scrollEnabled={screen !== 'scan' || !dragging}
                  keyboardShouldPersistTaps="handled"
                  key={version}
                  contentContainerStyle={{
                    padding: 17,
                    gap: 13,
                    paddingBottom: 26,
                  }}
                >
                  {content()}
                </ScrollView>
              </KeyboardAvoidingView>
            )}
            {browsing && <SafeAdContainer key={width} height={height} />}
            <SafeBottomBar>
              {main ? (
                nav
              ) : screen === 'review' ? (
                <View style={{ padding: 10 }}>
                  <Btn
                    i="download"
                    l={t('Choose export options', 'اختيار التصدير')}
                    kind="primary"
                    on={() => go('options')}
                  />
                </View>
              ) : screen === 'preview' && result ? (
                <View style={{ padding: 10 }}>
                  <Btn
                    kind="primary"
                    i={saved ? 'home' : 'save'}
                    l={
                      saved
                        ? t('Done • Home', 'تم • الرئيسية')
                        : t('Save new copy', 'حفظ نسخة جديدة')
                    }
                    on={() => {
                      if (!saved) save(result);
                      else {
                        if (saved === 'verified')
                          call('done', { id: result.id }).catch(failure);
                        go('home');
                      }
                    }}
                  />
                </View>
              ) : null}
            </SafeBottomBar>
          </>
        )}
        {busy && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              bottom: 0,
              right: 0,
              backgroundColor: '#12283E66',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Card>
              <ActivityIndicator color={c.accent} />
              <T center>
                {t('Working on device', 'جارٍ التنفيذ محليًا')} {progress || ''}
                {progress ? '%' : ''}
              </T>
              <Btn l={t('Cancel', 'إلغاء')} on={() => call('cancel')} />
            </Card>
          </View>
        )}
      </ScreenContainer>
    </UI.Provider>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Desk />
    </SafeAreaProvider>
  );
}
