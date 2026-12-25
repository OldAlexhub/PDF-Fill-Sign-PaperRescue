import React, { useState } from 'react';
import { View } from 'react-native';
import { Btn, T, Row, Card, Input, useUI, Glyph } from './ui';
import { Doc, Profile, change, fresh, suggestion, uid } from './model';
export function People({
  profiles,
  put,
  erase,
}: {
  profiles: Profile[];
  put: (p: Profile) => void;
  erase: (id: string) => void;
}) {
  const { c, t } = useUI(),
    [p, set] = useState<Profile>();
  if (!p)
    return (
      <>
        <T color={c.sub}>
          {t(
            'Choose whose details to use each time. Profiles stay encrypted on this device.',
            'اختر صاحب البيانات في كل مرة. الملفات مشفرة على هذا الجهاز.',
          )}
        </T>
        <Btn
          l={t('New profile', 'ملف جديد')}
          i="add"
          kind="primary"
          on={() =>
            set({
              id: uid(),
              name: '',
              kind: 'profile',
              category: 'person',
              role: '',
              updated: Date.now(),
              fields: [[t('Name', 'الاسم'), '']],
            })
          }
        />
        {profiles.map(a => (
          <Card key={a.id} on={() => set(a)}>
            <Row>
              <View
                style={{
                  backgroundColor: c.wash,
                  padding: 14,
                  borderRadius: 25,
                }}
              >
                <Glyph i="profile" />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <T b size={17}>
                  {a.name}
                </T>
                <T color={c.sub}>
                  {a.role} · {a.fields.length} {t('fields', 'حقول')}
                </T>
              </View>
              <Glyph i="arrow" />
            </Row>
          </Card>
        ))}
        <Card>
          <Glyph i="secure" />
          <T b>{t('You choose what to keep', 'أنت تختار ما تحفظه')}</T>
          <T color={c.sub}>
            {t(
              'Only add details you reuse. Avoid identity numbers and financial information. Editing a profile leaves saved copies unchanged.',
              'أضف فقط ما تحتاجه. تجنب أرقام الهوية والبيانات المالية. التعديل لا يغير النسخ المحفوظة.',
            )}
          </T>
        </Card>
      </>
    );
  const patch = (v: Partial<Profile>) => set({ ...p, ...v });
  return (
    <>
      <Input
        placeholder={t('Profile name', 'اسم الملف')}
        value={p.name}
        onChangeText={name => patch({ name })}
      />
      <Row wrap>
        {['person', 'business', 'vehicle', 'custom'].map((category, i) => (
          <Btn
            key={category}
            l={t(
              ['Person', 'Business', 'Vehicle', 'Custom'][i],
              ['شخص', 'شركة', 'مركبة', 'مخصص'][i],
            )}
            kind={p.category === category ? 'soft' : 'plain'}
            on={() => patch({ category })}
          />
        ))}
      </Row>
      <Input
        placeholder={t(
          'Role, e.g. Child or Guardian',
          'الدور مثل طفل أو ولي أمر',
        )}
        value={p.role}
        onChangeText={role => patch({ role })}
      />
      {p.fields.map((pair, i) => (
        <Card key={i}>
          {pair.map((value, j) => (
            <Input
              key={j}
              value={value}
              placeholder={
                j ? t('Value', 'القيمة') : t('Field name', 'اسم الحقل')
              }
              onChangeText={v => {
                const fields = p.fields.slice();
                fields[i] = j ? [pair[0], v] : [v, pair[1]];
                patch({ fields });
              }}
            />
          ))}
          <Btn
            l={t('Remove field', 'حذف الحقل')}
            kind="danger"
            on={() => patch({ fields: p.fields.filter((_, j) => i !== j) })}
          />
        </Card>
      ))}
      <Btn
        l={t('Add field', 'إضافة حقل')}
        i="add"
        on={() => patch({ fields: [...p.fields, ['', '']] })}
      />
      <Btn
        l={t('Save profile', 'حفظ الملف')}
        kind="primary"
        disabled={
          !p.name.trim() ||
          !p.role.trim() ||
          !p.fields.length ||
          p.fields.some(([a, b]) => !a.trim() || !b.trim())
        }
        on={() => {
          put({ ...p, updated: Date.now() });
          set(undefined);
        }}
      />
      <Btn l={t('Cancel', 'إلغاء')} on={() => set(undefined)} />
      {profiles.some(a => a.id === p.id) && (
        <Btn
          l={t('Delete profile', 'حذف الملف')}
          kind="danger"
          on={() => {
            erase(p.id);
            set(undefined);
          }}
        />
      )}
    </>
  );
}
export function Reuse({
  base,
  profiles,
  create,
}: {
  base: Doc;
  profiles: Profile[];
  create: (docs: Doc[]) => void;
}) {
  const { c, t } = useUI(),
    [chosen, set] = useState<Profile[]>([]),
    [drafts, preview] = useState<Doc[]>([]);
  const roles = Array.from(
    new Set(base.marks.map(m => m.role).filter(Boolean)),
  );
  const groups = roles.map(r =>
    chosen.filter(a => a.role.toLowerCase() === r.toLowerCase()),
  );
  const count = Math.max(1, ...groups.map(g => g.length));
  function build() {
    preview(
      Array.from({ length: count }, (_, i) => {
        let d = fresh(base, 'draft', base.title + ' · ' + (i + 1));
        for (const g of groups) {
          const p = g.length === 1 ? g[0] : g[i];
          if (!p) continue;
          for (const m of d.marks) {
            const value = suggestion(m, p);
            if (value) d = change(d, { ...m, value, dirty: true });
          }
        }
        return d;
      }),
    );
  }
  return (
    <>
      <T b size={19}>
        {base.title}
      </T>
      <T color={c.sub}>
        {t(
          'Start with empty answers. Choose profiles by role. Multiple recipients for one role create separate drafts.',
          'ابدأ بإجابات فارغة واختر حسب الدور. اختيار عدة أشخاص لدور واحد ينشئ مسودات منفصلة.',
        )}
      </T>
      {drafts.length ? (
        <>
          {drafts.map((d, i) => (
            <Card key={d.id}>
              <T b>{t('Review draft ', 'راجع المسودة ') + (i + 1)}</T>
              <Input
                value={d.title}
                onChangeText={title =>
                  preview(drafts.map(a => (a === d ? { ...d, title } : a)))
                }
              />
              {d.marks.map(m => (
                <View key={m.id}>
                  <T color={c.sub}>
                    {m.role} · {m.label || m.type}
                  </T>
                  {['text', 'date', 'initial'].includes(m.type) ? (
                    <Input
                      value={m.value}
                      placeholder={t('Blank', 'فارغ')}
                      onChangeText={value =>
                        preview(
                          drafts.map(a =>
                            a === d
                              ? change(a, { ...m, value, dirty: true })
                              : a,
                          ),
                        )
                      }
                    />
                  ) : (
                    <T>{t('Add in editor', 'أضف في المحرر')}</T>
                  )}
                </View>
              ))}
            </Card>
          ))}
          <Btn
            l={t('Create reviewed drafts', 'إنشاء المسودات المراجعة')}
            kind="primary"
            on={() => create(drafts)}
          />
          <Btn
            l={t('Change selection', 'تغيير الاختيار')}
            on={() => preview([])}
          />
        </>
      ) : (
        <>
          {roles.map(r => (
            <Card key={r}>
              <T b>{r}</T>
              {profiles
                .filter(a => a.role.toLowerCase() === r.toLowerCase())
                .map(a => (
                  <Btn
                    key={a.id}
                    l={a.name}
                    kind={chosen.includes(a) ? 'primary' : 'soft'}
                    on={() =>
                      set(
                        chosen.includes(a)
                          ? chosen.filter(v => v !== a)
                          : [...chosen, a],
                      )
                    }
                  />
                ))}
            </Card>
          ))}
          <Btn
            l={
              t('Review suggestions', 'مراجعة الاقتراحات') + ' (' + count + ')'
            }
            kind="primary"
            disabled={groups.filter(g => g.length > 1).length > 1}
            on={build}
          />
          <Btn
            l={t('Open a blank copy', 'فتح نسخة فارغة')}
            kind="soft"
            on={() => create([fresh(base, 'draft', base.title)])}
          />
        </>
      )}
    </>
  );
}
