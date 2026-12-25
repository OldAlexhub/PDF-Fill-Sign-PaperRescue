import React, { createContext, useContext, ReactNode } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  TextInputProps,
  ViewStyle,
  ScrollView,
  StatusBar,
  Image,
  requireNativeComponent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
export const light = {
  bg: '#F7F7F3',
  card: '#FFFFFF',
  ink: '#112E46',
  sub: '#536678',
  line: '#DDE5E6',
  accent: '#006F65',
  wash: '#DCF2ED',
  amber: '#8F5100',
  warning: '#FFF0D8',
  red: '#AA3636',
};
export const dark = {
  bg: '#0C1924',
  card: '#162939',
  ink: '#F2F7FA',
  sub: '#B5C7D4',
  line: '#304858',
  accent: '#65E0C9',
  wash: '#143F42',
  amber: '#FFCA7B',
  warning: '#412E19',
  red: '#FF9994',
};
export const UI = createContext({
  c: light,
  ar: false,
  t: (en: string, _ar: string) => en,
});
export function useUI() {
  return useContext(UI);
}
export type Action = () => void;
const icons = {
  add: 'e145',
  back: 'e5c4',
  next: 'e5c8',
  check: 'e834',
  arrow: 'e5cc',
  close: 'e5cd',
  copy: 'e14d',
  crop: 'e437',
  template: 'e99b',
  date: 'e916',
  delete: 'e872',
  pdf: 'e873',
  scan: 'e5fa',
  done: 'e876',
  sign: 'e746',
  edit: 'e3c9',
  warn: 'e001',
  review: 'f0c5',
  folder: 'e2c8',
  tools: 'f10b',
  highlight: 'e25f',
  history: 'e889',
  home: 'e88a',
  image: 'e3f4',
  list: 'e0ee',
  lock: 'e897',
  more: 'e5d3',
  profile: 'e7fd',
  photos: 'e413',
  print: 'e8ad',
  radio: 'e837',
  redo: 'e15a',
  download: 'e171',
  search: 'e8b6',
  settings: 'e8b8',
  share: 'e80d',
  star: 'e838',
  text: 'e262',
  tune: 'e429',
  undo: 'e166',
  secure: 'e8e8',
  pages: 'e8e9',
  people: 'e7ef',
  good: 'e86c',
  zoom: 'e8ff',
  minus: 'e900',
  up: 'e5d8',
  down: 'e5db',
  rotate: 'e41a',
  preview: 'e8f4',
  outline: 'e835',
  save: 'e161',
  badge: 'ea67',
  layers: 'e53b',
  library: 'e02f',
};
export type Icon = keyof typeof icons;
export function Glyph({
  i,
  color,
  size = 23,
}: {
  i: Icon;
  color?: string;
  size?: number;
}) {
  let { c, ar } = useUI();
  return (
    <Text
      accessible={false}
      allowFontScaling={false}
      style={{
        fontFamily: 'MaterialIcons',
        fontSize: size,
        color: color || c.accent,
        transform: [
          { scaleX: ar && ['back', 'next', 'arrow'].includes(i) ? -1 : 1 },
        ],
      }}
    >
      {String.fromCodePoint(parseInt(icons[i], 16))}
    </Text>
  );
}
export function T({
  children,
  size = 15,
  b = false,
  color,
  center = false,
  lines,
}: {
  children: ReactNode;
  size?: number;
  b?: boolean;
  color?: string;
  center?: boolean;
  lines?: number;
}) {
  let { c, ar } = useUI();
  return (
    <Text
      numberOfLines={lines}
      style={{
        fontSize: size,
        fontWeight: b ? '700' : '400',
        color: color || c.ink,
        textAlign: center ? 'center' : ar ? 'right' : 'left',
        lineHeight: Math.ceil(size * 1.38),
      }}
    >
      {children}
    </Text>
  );
}
export function Row({
  children,
  wrap = false,
  style,
}: {
  children: ReactNode;
  wrap?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          flexWrap: wrap ? 'wrap' : 'nowrap',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Card({
  children,
  on,
  style,
}: {
  children: ReactNode;
  on?: Action;
  style?: ViewStyle;
}) {
  let { c } = useUI();
  let box: ViewStyle = {
    backgroundColor: c.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.line,
    padding: 16,
    gap: 10,
    ...style,
  };
  return on ? (
    <Pressable accessibilityRole="button" onPress={on} style={box}>
      {children}
    </Pressable>
  ) : (
    <View style={box}>{children}</View>
  );
}
export function Btn({
  l,
  i,
  on,
  kind = 'plain',
  small = false,
  hide = false,
  flex = false,
  disabled = false,
}: {
  l: string;
  i?: Icon;
  on: Action;
  kind?: 'primary' | 'soft' | 'plain' | 'danger' | 'white';
  small?: boolean;
  hide?: boolean;
  flex?: boolean;
  disabled?: boolean;
}) {
  let { c } = useUI();
  let fg =
    kind === 'primary' || kind === 'white'
      ? '#fff'
      : kind === 'danger'
      ? c.red
      : c.accent;
  return (
    <Pressable
      disabled={disabled}
      accessibilityLabel={l}
      accessibilityRole="button"
      onPress={on}
      style={({ pressed }) => ({
        minHeight: 48,
        minWidth: 48,
        backgroundColor:
          kind === 'primary'
            ? '#00796C'
            : kind === 'soft'
            ? c.wash
            : 'transparent',
        flexDirection: small ? 'column' : 'row',
        gap: small ? 2 : 7,
        paddingHorizontal: hide ? 4 : small ? (flex ? 2 : 9) : 12,
        paddingVertical: 6,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        opacity: disabled ? 0.38 : pressed ? 0.65 : 1,
        flex: flex ? 1 : undefined,
      })}
    >
      {i && <Glyph i={i} color={fg} size={small ? 22 : 23} />}
      {!hide && (
        <T b size={small ? 12 : 15} color={fg} center>
          {l}
        </T>
      )}
    </Pressable>
  );
}
export function Input(p: TextInputProps) {
  let { c, ar } = useUI();
  return (
    <TextInput
      placeholderTextColor={c.sub}
      accessibilityLabel={p.placeholder}
      {...p}
      style={[
        {
          color: c.ink,
          fontSize: 16,
          padding: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.line,
          backgroundColor: c.card,
          minHeight: 50,
          textAlign: ar ? 'right' : 'left',
        },
        p.style,
      ]}
    />
  );
}
export function Strip({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator
      persistentScrollbar
      style={{ flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={{
        gap: 5,
        alignItems: 'center',
        paddingHorizontal: 6,
      }}
    >
      {children}
    </ScrollView>
  );
}
export function ScreenContainer({ children }: { children: ReactNode }) {
  const { ar, c } = useUI();
  // Reserve all system edges once, outside the entire stack. Native insets
  // follow the navigation bar to the side when the phone rotates.
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar barStyle={c === dark ? 'light-content' : 'dark-content'} />
      <View
        style={{
          flex: 1,
          maxWidth: 900,
          width: '100%',
          alignSelf: 'center',
          direction: ar ? 'rtl' : 'ltr',
          // Leave touch clearance even on devices with fractional density.
          paddingBottom: 6,
        }}
      >
        {children}
      </View>
    </SafeAreaView>
  );
}
export function SafeBottomBar({ children }: { children?: ReactNode }) {
  const { c } = useUI();
  if (!children) return null;
  return (
    <View
      style={{
        flexShrink: 0,
        backgroundColor: c.card,
        borderTopWidth: 1,
        borderColor: c.line,
      }}
    >
      {children}
    </View>
  );
}
const Banner = requireNativeComponent<{ style: ViewStyle }>('WorkspaceBanner');
export function SafeAdContainer({ height }: { height: number }) {
  return height > 0 ? (
    <View style={{ paddingVertical: 12 }}>
      <Banner style={{ width: '100%', height }} />
    </View>
  ) : null;
}
export function Brand() {
  return (
    <Row>
      <Image
        source={require('../assets/logo.png')}
        style={{ width: 38, height: 38, borderRadius: 11 }}
      />
      <T size={21} b>
        PaperRescue
      </T>
    </Row>
  );
}
