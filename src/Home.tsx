import React from 'react';
import { View, Pressable } from 'react-native';
import { Btn, T, Row, Card, Glyph, useUI, Icon } from './ui';
export default function Home({
  go,
  children,
}: {
  go: (to: string) => void;
  children?: React.ReactNode;
}) {
  const { c, t } = useUI();
  return (
    <>
      <Card
        style={{
          backgroundColor: '#112F48',
          borderWidth: 0,
          padding: 21,
          borderRadius: 22,
          gap: 16,
        }}
      >
        <Row>
          <View style={{ flex: 1, gap: 7 }}>
            <T color="#87E2D0" size={13} b>
              {t('PDF FILL & SIGN', 'تعبئة وتوقيع PDF')}
            </T>
            <T color="white" size={23} b>
              {t('Fill in your paperwork', 'أكمل مستنداتك')}
            </T>
            <T color="#D3E3EC" size={14}>
              {t(
                'Type, check boxes and sign. Save a new copy on your device.',
                'اكتب وحدد الخانات ووقّع. احفظ نسخة جديدة على جهازك.',
              )}
            </T>
          </View>
          <Glyph i="sign" size={54} color="#7DDECD" />
        </Row>
        <Pressable
          accessibilityRole="button"
          onPress={() => go('open')}
          style={{
            backgroundColor: '#87E2D0',
            paddingHorizontal: 18,
            paddingVertical: 15,
            borderRadius: 14,
          }}
        >
          <Row>
            <Glyph i="folder" color="#0E3943" />
            <View style={{ flex: 1 }}>
              <T color="#0E3943" b size={17}>
                {t('Open PDF', 'فتح PDF')}
              </T>
            </View>
            <Glyph i="next" color="#0E3943" />
          </Row>
        </Pressable>
      </Card>
      <Row>
        {(
          [
            ['scan', t('Scan', 'مسح')],
            ['photos', t('Photos', 'الصور')],
            ['template', t('Templates', 'القوالب')],
          ] as [Icon, string][]
        ).map(([i, l]) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            onPress={() => go(i)}
            style={{
              flex: 1,
              alignItems: 'center',
              gap: 7,
              paddingVertical: 7,
            }}
          >
            <View
              style={{ backgroundColor: c.wash, padding: 13, borderRadius: 18 }}
            >
              <Glyph i={i} size={26} />
            </View>
            <T center b size={14}>
              {l}
            </T>
          </Pressable>
        ))}
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <T b size={19}>
          {t('Recent documents', 'المستندات الأخيرة')}
        </T>
        <Btn l={t('Library', 'المكتبة')} i="library" on={() => go('library')} />
      </Row>
      {children || (
        <Card style={{ alignItems: 'center', paddingVertical: 27 }}>
          <Glyph i="history" size={36} />
          <T b size={17}>
            {t('Your drafts will appear here', 'ستظهر مسوداتك هنا')}
          </T>
          <T center color={c.sub}>
            {t(
              'Open a form or scan a page to start. Changes are saved as you work.',
              'افتح نموذجًا أو امسح صفحة. تُحفظ التعديلات تلقائيًا.',
            )}
          </T>
        </Card>
      )}
      <Row style={{ justifyContent: 'center' }}>
        <Glyph i="lock" size={16} color={c.sub} />
        <T size={13} color={c.sub}>
          {t('Private storage on this device', 'تخزين خاص على هذا الجهاز')}
        </T>
      </Row>
    </>
  );
}
