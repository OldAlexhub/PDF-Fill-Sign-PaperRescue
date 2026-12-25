import React, { useState } from 'react';
import { View } from 'react-native';
import { T, Btn, Card, Row, Input, Strip, Glyph, useUI } from './ui';
import { Doc, uid, bytes } from './model';
import { Thumb } from './Page';
type Actions = { open: (d: Doc) => void; mask: boolean };
export function Recent({ d, open, mask }: { d: Doc } & Actions) {
  const { c, t, ar } = useUI();
  return (
    <Card on={() => open(d)} style={{ padding: 12 }}>
      <Row style={{ gap: 13 }}>
        {mask || d.locked ? (
          <Glyph i="lock" />
        ) : (
          <Thumb source={d.source} page={d.page} />
        )}
        <View style={{ flex: 1, gap: 3 }}>
          <T b size={16} lines={2}>
            {mask ? t('Private document', 'مستند خاص') : d.title}
          </T>
          <T size={13} color={c.sub}>
            {t('Page ', 'صفحة ') +
              (d.page + 1) +
              ' / ' +
              d.pages.length +
              '  ·  ' +
              new Date(d.updated).toLocaleDateString(ar ? 'ar' : 'en', {
                month: 'short',
                day: 'numeric',
              })}
          </T>
          <T size={13} b color={c.accent}>
            {d.trash
              ? t('In trash', 'في المهملات')
              : d.locked
              ? t('Read only', 'للقراءة فقط')
              : d.kind === 'template'
              ? t('Use template', 'استخدم القالب')
              : d.kind === 'completed'
              ? t('Saved copy', 'نسخة محفوظة')
              : t('Resume draft', 'متابعة المسودة')}
          </T>
        </View>
        <Glyph
          i={d.favorite ? 'star' : 'arrow'}
          color={d.favorite ? c.amber : c.sub}
        />
      </Row>
    </Card>
  );
}
export function Library({
  docs,
  open,
  mask,
  put,
  erase,
  merge,
  templates = false,
  trash = false,
}: {
  docs: Doc[];
  put: (d: Doc) => void;
  erase: (id: string) => void;
  merge: (docs: Doc[]) => void;
  templates?: boolean;
  trash?: boolean;
} & Actions) {
  const { t, c } = useUI(),
    [q, Q] = useState(''),
    [filter, F] = useState(trash ? 5 : 0),
    [sort, S] = useState(false),
    [multi, M] = useState<string[]>([]),
    [item, I] = useState<Doc>(),
    [folder, B] = useState('');
  const list = docs
    .filter(
      d =>
        (templates ? d.kind === 'template' : true) &&
        !!d.trash === (filter === 5) &&
        (!folder || d.folder === folder) &&
        (!filter ||
          filter === 5 ||
          (filter === 1 && d.favorite) ||
          d.kind === ['', '', 'draft', 'completed', 'template'][filter]) &&
        [d.title, d.folder, ...d.pages.map(p => p.ocr)]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort ? a.title.localeCompare(b.title) : b.updated - a.updated,
    );
  function save(d: Doc) {
    put(d);
    I(undefined);
  }
  if (item)
    return (
      <>
        <T b>{t('Document details', 'بيانات المستند')}</T>
        <Input
          value={item.title}
          placeholder={t('Title', 'العنوان')}
          onChangeText={title => I({ ...item, title })}
        />
        <Input
          value={item.folder || ''}
          placeholder={t('Folder name', 'اسم المجلد')}
          onChangeText={f => I({ ...item, folder: f })}
        />
        <T color={c.sub}>{bytes(item.bytes)}</T>
        {item.trash ? (
          <>
            <Btn
              l={t('Restore', 'استعادة')}
              kind="primary"
              on={() => save({ ...item, trash: undefined })}
            />
            <Btn
              l={t('Delete permanently', 'حذف نهائي')}
              kind="danger"
              on={() => {
                erase(item.id);
                I(undefined);
              }}
            />
          </>
        ) : (
          <>
            <Btn
              kind="soft"
              i={item.favorite ? 'star' : 'outline'}
              l={t('Favorite', 'مفضل')}
              on={() => I({ ...item, favorite: !item.favorite })}
            />
            <Btn
              kind="primary"
              disabled={!item.title.trim()}
              l={t('Save changes', 'حفظ التعديلات')}
              on={() => save(item)}
            />
            <Btn
              i="copy"
              l={t('Duplicate', 'تكرار')}
              on={() =>
                save({
                  ...item,
                  created: Date.now(),
                  id: uid(),
                  title: item.title + ' · ' + t('copy', 'نسخة'),
                })
              }
            />
            <Btn
              i="delete"
              kind="danger"
              l={t('Move to trash', 'نقل للمهملات')}
              on={() => save({ ...item, trash: Date.now() })}
            />
          </>
        )}
        <Btn l={t('Cancel', 'إلغاء')} on={() => I(undefined)} />
      </>
    );
  return (
    <>
      {templates && (
        <T color={c.sub}>
          {t(
            'Start from a blank layout. To make one, open an unused form and choose Template in the editor.',
            'ابدأ بقالب فارغ. لإنشائه افتح نموذجًا فارغًا واختر حفظ قالب.',
          )}
        </T>
      )}
      <Input
        value={q}
        onChangeText={Q}
        placeholder={t(
          'Search titles and recognized text',
          'بحث في العناوين والنص المقروء',
        )}
      />
      {!templates && (
        <Strip>
          {[
            'All',
            'Favorites',
            'Drafts',
            'Completed',
            'Templates',
            'Trash',
          ].map((l, i) => (
            <Btn
              key={l}
              l={t(
                l,
                ['الكل', 'مفضلة', 'مسودات', 'مكتملة', 'قوالب', 'المهملات'][i],
              )}
              kind={filter === i ? 'soft' : 'plain'}
              on={() => {
                F(i);
                M([]);
              }}
            />
          ))}
        </Strip>
      )}
      <Row wrap>
        <Btn
          l={sort ? t('A–Z', 'أ–ي') : t('Newest first', 'الأحدث أولًا')}
          i="tune"
          on={() => S(!sort)}
        />
        {Array.from(new Set(docs.map(d => d.folder).filter(Boolean))).map(f => (
          <Btn
            key={f}
            i="folder"
            l={f!}
            kind={folder === f ? 'soft' : 'plain'}
            on={() => B(folder === f ? '' : f!)}
          />
        ))}
      </Row>
      {!!multi.length && (
        <Btn
          l={t('Combine selected', 'دمج المحدد') + ' (' + multi.length + ')'}
          kind="primary"
          on={() => merge(multi.map(k => docs.find(a => a.id === k)!))}
        />
      )}
      {list.map(d => (
        <View key={d.id}>
          <Recent d={d} mask={mask} open={d.trash ? I : open} />
          <Row style={{ justifyContent: 'space-between' }}>
            {!d.locked && !d.trash && d.kind === 'draft' && (
              <Btn
                i={multi.includes(d.id) ? 'check' : 'layers'}
                l={t('Select for merge', 'تحديد للدمج')}
                on={() =>
                  M(
                    multi.includes(d.id)
                      ? multi.filter(k => k !== d.id)
                      : [...multi, d.id],
                  )
                }
              />
            )}
            <Btn
              l={
                d.trash
                  ? t('Restore or delete', 'استعادة أو حذف')
                  : t('Manage', 'إدارة')
              }
              i="more"
              on={() => I(d)}
            />
          </Row>
        </View>
      ))}
      {!list.length && (
        <Card>
          <T center>
            {t('No documents here yet.', 'لا توجد مستندات هنا بعد.')}
          </T>
        </Card>
      )}
      <T size={13} color={c.sub}>
        {t(
          'Trash stays on this device until you delete it. External originals and saved copies are unaffected.',
          'تبقى المهملات هنا حتى تحذفها. لا تتأثر الملفات الخارجية.',
        )}
      </T>
    </>
  );
}
