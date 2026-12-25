import React, { useState, useEffect } from 'react';
import {
  View,
  Image,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Btn, T, Row, Card, Input, useUI, Strip } from './ui';
import { Doc, Photo, range, bytes, Result } from './model';
import { Thumb, Corners } from './Page';
import { call, Run } from './native';
export function Scan({
  photos,
  set,
  add,
  run,
  finish,
  drag,
}: {
  photos: Photo[];
  set: (a: Photo[]) => void;
  add: (camera: boolean, replace?: number) => void;
  run: Run;
  finish: (d: Doc) => void;
  drag: (active: boolean) => void;
}) {
  const { c, t } = useUI();
  const [n, N] = useState(0),
    [uri, preview] = useState(''),
    [adjust, adjusting] = useState(false),
    [error, bad] = useState(false);
  const p = photos[n] || photos[0];
  const { height } = useWindowDimensions();
  const count = photos.length;
  useEffect(() => {
    N(count - 1);
    adjusting(false);
  }, [count]);
  useEffect(() => {
    let active = true;
    preview('');
    bad(false);
    if (!adjust)
      call<string>('correct', p)
        .then(s => {
          if (active) preview(s);
        })
        .catch(() => {
          if (active) {
            bad(true);
            adjusting(true);
          }
        });
    return () => {
      active = false;
    };
  }, [p, adjust]);
  const change = (a: Photo) => set(photos.map(v => (v === p ? a : v)));
  const hints: Record<string, string> = {
    blur: t(
      'Small print may be blurry. Hold steady or retake.',
      'قد يكون النص ضبابيًا. ثبّت الهاتف أو أعد التصوير.',
    ),
    dark: t(
      'Low light. Check the smallest print.',
      'إضاءة منخفضة. تحقق من النص الصغير.',
    ),
    glare: t(
      'Possible glare. Tilt the page away from the light.',
      'انعكاس محتمل. أمل الورقة بعيدًا عن الضوء.',
    ),
    edges: t(
      'Full frame kept. Adjust the corners if needed.',
      'تم الاحتفاظ بكامل الصورة. عدّل الزوايا عند الحاجة.',
    ),
  };
  const modeLabels = [
    t('Auto', 'تلقائي'),
    t('Original', 'أصلية'),
    t('Enhanced', 'محسنة'),
    t('Gray', 'رمادي'),
  ];
  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <T b size={16} color={error || p.hint ? c.amber : c.accent}>
            {error
              ? t('Check corner order', 'تحقق من ترتيب الزوايا')
              : adjust
              ? t('Drag the four corners', 'اسحب الزوايا الأربع')
              : p.hint
              ? t('Check this page', 'راجع الصفحة')
              : t('Page detected', 'اكتُشفت الصفحة')}
          </T>
          <T size={13} color={c.sub}>
            {adjust
              ? t(
                  'Keep the handles on the paper edges.',
                  'ضع النقاط على حواف الورقة.',
                )
              : hints[p.hint] ||
                t(
                  'Straightened • check all four edges',
                  'تمت التسوية • راجع الحواف',
                )}
          </T>
        </View>
        <Btn l={t('Retake', 'إعادة')} i="scan" on={() => add(true, n)} />
      </Row>
      {count > 1 && (
        <Strip>
          {photos.map((a, i) => (
            <Btn
              key={a.ref}
              l={t('Page ', 'صفحة ') + (i + 1)}
              kind={a === p ? 'primary' : 'soft'}
              on={() => {
                N(i);
                adjusting(false);
              }}
            />
          ))}
        </Strip>
      )}
      {adjust ? (
        <Corners p={p} set={change} drag={drag} />
      ) : (
        <View
          style={{
            backgroundColor: c.line,
            borderRadius: 16,
            padding: 10,
            justifyContent: 'center',
            height: Math.min(445, Math.max(245, height - 495)),
          }}
        >
          {uri ? (
            <Image
              source={{ uri }}
              resizeMode="contain"
              style={{ width: '100%', height: '100%' }}
            />
          ) : (
            <ActivityIndicator color={c.accent} />
          )}
        </View>
      )}
      {adjust ? (
        <Row wrap>
          <Btn
            l={t('Full frame', 'كامل الصورة')}
            on={() => change({ ...p, points: [0, 0, 1, 0, 1, 1, 0, 1] })}
          />
          {p.detected && (
            <Btn
              l={t('Reset', 'إعادة ضبط')}
              on={() => change({ ...p, points: p.detected! })}
            />
          )}
          <Btn
            kind="primary"
            i="done"
            l={t('Apply corners', 'تطبيق')}
            on={() => adjusting(false)}
          />
        </Row>
      ) : (
        <>
          <Row style={{ gap: 0 }}>
            {['auto', 'original', 'enhance', 'gray'].map((mode, i) => (
              <Btn
                key={mode}
                flex
                l={modeLabels[i]}
                kind={p.mode === mode ? 'soft' : 'plain'}
                on={() => change({ ...p, mode })}
              />
            ))}
          </Row>
          <Row>
            <Btn
              flex
              i="crop"
              l={t('Adjust corners', 'تعديل الزوايا')}
              on={() => adjusting(true)}
            />
            <Btn
              flex
              i="rotate"
              l={t('Rotate', 'تدوير') + ' ' + p.rot + '°'}
              on={() => change({ ...p, rot: (p.rot + 90) % 360 })}
            />
          </Row>
          <Row>
            <Btn
              flex
              i="scan"
              kind="soft"
              l={t('Scan next', 'مسح آخر')}
              on={() => add(true)}
            />
            <Btn
              flex
              kind="soft"
              i="photos"
              l={t('Add photo', 'إضافة صورة')}
              on={() => add(false)}
            />
          </Row>
          {count > 1 && (
            <Row wrap>
              {[-1, 1].map(delta => (
                <Btn
                  key={delta}
                  l={delta < 0 ? t('Earlier', 'السابق') : t('Later', 'التالي')}
                  disabled={!photos[n + delta]}
                  on={() => {
                    const a = photos.slice();
                    a.splice(n, 1);
                    a.splice(n + delta, 0, p);
                    set(a);
                    N(n + delta);
                  }}
                />
              ))}
              <Btn
                kind="danger"
                l={t('Remove page', 'حذف الصفحة')}
                on={() => set(photos.filter(a => a !== p))}
              />
            </Row>
          )}
          <Btn
            l={t('Create PDF', 'إنشاء PDF') + '  ·  ' + count}
            kind="primary"
            disabled={!uri}
            i="pdf"
            on={() =>
              run(async () =>
                finish(
                  await call<Doc>('scan', {
                    photos,
                    title: t('Scan ', 'مسح ') + new Date().toLocaleDateString(),
                  }),
                ),
              )
            }
          />
          <T center size={13} color={c.sub}>
            {t(
              'Latin text recognition runs on this device.',
              'التعرّف على النص اللاتيني يتم على جهازك.',
            )}
          </T>
        </>
      )}
    </>
  );
}
export function Arrange({
  docs,
  all,
  run,
  finish,
}: {
  docs: Doc[];
  all: Doc[];
  run: Run;
  finish: (d: Doc) => void;
}) {
  const { c, t } = useUI(),
    [q, Q] = useState('');
  function items(d: Doc) {
    return d.pages.map((_, page) => ({ id: d.id, page, rotate: 0 }));
  }
  const [steps, stack] = useState([docs.flatMap(items)]),
    order = steps[steps.length - 1];
  const set = (a: typeof order) => stack([...steps.slice(-30), a]);
  const selected = range(q, order.length);
  return (
    <>
      <T color={c.sub}>
        {t(
          'Changes create a separate PDF. Form values become fixed. Review annotations in the preview.',
          'ينشئ التعديل ملفًا منفصلًا بقيم ثابتة. راجع التعليقات في المعاينة.',
        )}
      </T>
      <Input
        placeholder={t('Keep pages, e.g. 1-3, 5', 'الصفحات مثل 1-3, 5')}
        value={q}
        onChangeText={Q}
      />
      <Row>
        <Btn
          l={t('Extract range', 'استخراج')}
          disabled={!selected.length}
          kind="soft"
          on={() => {
            set(selected.map(i => order[i]));
            Q('');
          }}
        />
        <Btn
          l={t('Undo', 'تراجع')}
          disabled={steps.length < 2}
          i="undo"
          on={() => stack(steps.slice(0, -1))}
        />
      </Row>
      <Btn
        l={t('Create new copy', 'إنشاء نسخة جديدة') + ' (' + order.length + ')'}
        kind="primary"
        on={() =>
          run(async () =>
            finish(
              await call<Doc>('arrange', {
                docs: all.filter(d => order.some(o => o.id === d.id)),
                order,
              }),
            ),
          )
        }
      />
      {order.map((item, i) => {
        const d = all.find(a => a.id === item.id)!;
        return (
          <Card key={i}>
            <Row>
              <View style={{ transform: [{ rotate: item.rotate + 'deg' }] }}>
                <Thumb source={d.source} page={item.page} />
              </View>
              <View style={{ flex: 1 }}>
                <T b lines={1}>
                  {i + 1}. {d.title}
                </T>
                <T color={c.sub}>
                  {t('Source page ', 'الصفحة الأصلية ') + (item.page + 1)} ·{' '}
                  {item.rotate}°
                </T>
              </View>
            </Row>
            <Row>
              {[-1, 1].map(delta => (
                <Btn
                  key={delta}
                  l={delta < 0 ? t('Up', 'أعلى') : t('Down', 'أسفل')}
                  i={delta < 0 ? 'up' : 'down'}
                  small
                  disabled={!order[i + delta]}
                  on={() => {
                    const a = order.slice();
                    a.splice(i, 1);
                    a.splice(i + delta, 0, item);
                    set(a);
                  }}
                />
              ))}
              <Btn
                l={t('Rotate', 'تدوير')}
                i="rotate"
                small
                on={() =>
                  set(
                    order.map((a, j) =>
                      i === j ? { ...a, rotate: (a.rotate + 90) % 360 } : a,
                    ),
                  )
                }
              />
              <Btn
                l={t('Copy', 'نسخ')}
                i="copy"
                small
                on={() => set([...order.slice(0, i), item, ...order.slice(i)])}
              />
              <Btn
                l={t('Delete', 'حذف')}
                i="delete"
                small
                disabled={order.length === 1}
                on={() => set(order.filter((_, j) => j !== i))}
              />
            </Row>
          </Card>
        );
      })}
      <T b>{t('Insert from Library', 'إدراج من المكتبة')}</T>
      {all.map(d => (
        <Btn
          key={d.id}
          i="add"
          l={d.title}
          on={() => set([...order, ...items(d)])}
        />
      ))}
    </>
  );
}
export function Options({
  d,
  editable,
  run,
  finish,
}: {
  d: Doc;
  editable: boolean;
  run: Run;
  finish: (r: Result) => void;
}) {
  const { c, t } = useUI(),
    [mode, S] = useState(editable ? 'editable' : 'flat'),
    [target, F] = useState(''),
    [pass, P] = useState(''),
    [name, N] = useState(d.title + ' - ' + t('copy', 'نسخة'));
  const pdf = mode === 'flat' || mode === 'editable',
    ext = pdf ? 'pdf' : mode;
  return (
    <>
      <T b>{t('New filename', 'اسم الملف الجديد')}</T>
      <Input
        value={name}
        onChangeText={N}
        placeholder={t('Filename', 'اسم الملف')}
      />
      {['flat', 'editable', 'png', 'jpg'].map((v, i) => (
        <Card
          key={v}
          style={{
            borderColor: mode === v ? c.accent : c.line,
            backgroundColor: mode === v ? c.wash : c.card,
          }}
          on={() => S(v)}
        >
          <T b>
            {(mode === v ? '●  ' : '○  ') +
              t(
                [
                  'Flattened PDF',
                  'Editable PDF',
                  'This page as PNG',
                  'This page as JPEG',
                ][i],
                [
                  'PDF ثابت',
                  'PDF قابل للتعبئة',
                  'هذه الصفحة PNG',
                  'هذه الصفحة JPEG',
                ][i],
              )}
          </T>
          {i < 2 && (
            <T size={14} color={c.sub}>
              {i
                ? t(
                    'Existing supported form fields stay editable. Added marks are fixed.',
                    'تبقى الحقول الأصلية المدعومة قابلة للتعديل. العلامات ثابتة.',
                  )
                : t(
                    'Fix values and drawn signatures in place for sharing.',
                    'تثبيت القيم والتواقيع المرسومة للمشاركة.',
                  )}
            </T>
          )}
        </Card>
      ))}
      {pdf && (
        <>
          <T b>{t('Compress images • optional', 'ضغط الصور • اختياري')}</T>
          <T color={c.sub}>
            {t('Source', 'الأصل')} {bytes(d.bytes)} ·{' '}
            {t('Check legibility in preview.', 'تحقق من الوضوح في المعاينة.')}
          </T>
          <Row wrap>
            {[500, 1024, 2048, 5120].map(k => (
              <Btn
                key={k}
                l={k === 500 ? '500 KB' : k / 1024 + ' MB'}
                kind={target === String(k) ? 'primary' : 'soft'}
                on={() => F(target === String(k) ? '' : String(k))}
              />
            ))}
          </Row>
          <Input
            value={target}
            onChangeText={F}
            placeholder={t('Custom target in KB', 'الحجم بالكيلوبايت')}
            keyboardType="number-pad"
          />
          <Input
            value={pass}
            secureTextEntry
            onChangeText={P}
            autoCapitalize="none"
            placeholder={t(
              'Optional password for new PDF',
              'كلمة مرور اختيارية للنسخة',
            )}
          />
        </>
      )}
      <Btn
        kind="primary"
        l={t('Generate preview', 'إنشاء المعاينة')}
        i="preview"
        disabled={!name.trim() || !!(pdf && target && !(Number(target) > 0))}
        on={() =>
          run(async () => {
            const r = await call<Result>(pdf ? 'export' : 'raster', {
              doc: d,
              page: d.page,
              editable: mode === 'editable',
              target: Number(target) * 1024,
              password: pass,
              ext,
            });
            finish({
              ...r,
              name: name.replace(/[\\/:*?"<>|]/g, '-') + '.' + ext,
              ...(pdf && target ? { target: Number(target) * 1024 } : {}),
            });
          })
        }
      />
    </>
  );
}
