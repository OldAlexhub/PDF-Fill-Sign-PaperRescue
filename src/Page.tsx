import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Image,
  Text,
  ActivityIndicator,
  GestureResponderEvent,
  LayoutChangeEvent,
  requireNativeComponent,
  DeviceEventEmitter,
  ViewStyle,
} from 'react-native';
import { call } from './native';
import { Mark, Page, Photo } from './model';
import { useUI, Btn, Glyph } from './ui';
export function useTile(
  source: string,
  page: number,
  width: number,
  image = false,
) {
  const [uri, set] = useState(''),
    [retry, again] = useState(0);
  useEffect(() => {
    let alive = true;
    set('');
    if (source)
      call<string>(image ? 'photoTile' : 'tile', {
        source,
        page,
        width,
        ref: source,
      })
        .then(v => {
          if (alive) set(v);
        })
        .catch(() => {
          if (alive) set('error');
        });
    return () => {
      alive = false;
    };
  }, [source, page, width, retry, image]);
  return { uri, retry: () => again(x => x + 1) };
}
export function Thumb({
  source,
  page = 0,
  w = 54,
  h = 70,
}: {
  source: string;
  page?: number;
  w?: number;
  h?: number;
}) {
  const { uri } = useTile(source, page, 220);
  return (
    <View
      style={{
        width: w,
        height: h,
        backgroundColor: '#E8EFEF',
        borderRadius: 6,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {uri && uri !== 'error' ? (
        <Image
          source={{ uri }}
          style={{ width: w, height: h }}
          resizeMode="contain"
        />
      ) : (
        <Glyph i="pdf" />
      )}
    </View>
  );
}
type Point = { x: number; y: number };
function line(a: Point, b: Point, color: string, stroke: number, key: number) {
  return (
    <View
      key={key}
      style={{
        position: 'absolute',
        left: (a.x + b.x - Math.hypot(b.x - a.x, b.y - a.y)) / 2,
        top: (a.y + b.y - stroke) / 2,
        width: Math.hypot(b.x - a.x, b.y - a.y) + 1,
        height: stroke,
        borderRadius: stroke,
        backgroundColor: color,
        transform: [{ rotate: Math.atan2(b.y - a.y, b.x - a.x) + 'rad' }],
      }}
    />
  );
}
function Ink({
  value,
  w,
  h,
  color,
}: {
  value: string;
  w: number;
  h: number;
  color: string;
}) {
  const paths: number[][] = value ? JSON.parse(value) : [];
  return (
    <>
      {paths.map((s, i) => (
        <React.Fragment key={i}>
          {s.map((x, j) =>
            j % 2 === 0 && j > 0
              ? line(
                  { x: s[j - 2] * w, y: s[j - 1] * h },
                  { x: x * w, y: s[j + 1] * h },
                  color,
                  Math.max(1.5, h / 28),
                  j,
                )
              : null,
          )}
        </React.Fragment>
      ))}
    </>
  );
}
const NativeInk = requireNativeComponent<{
  strokes: string;
  style: ViewStyle;
  accessibilityLabel: string;
}>('PaperInk');
export function Pad({
  value,
  set,
}: {
  value: string;
  set: (value: string) => void;
}) {
  const { t } = useUI();
  useEffect(() => {
    const listener = DeviceEventEmitter.addListener('paperStroke', set);
    return () => listener.remove();
  }, [set]);
  return (
    <View
      style={{
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#9DB2BE',
        overflow: 'hidden',
        direction: 'ltr',
      }}
    >
      <NativeInk
        strokes={value}
        style={{ width: '100%', height: 155 }}
        accessibilityLabel={t('Draw here', 'ارسم هنا')}
      />
    </View>
  );
}
function PhotoMark({ id }: { id: string }) {
  let { uri } = useTile(id, 0, 0, true);
  return uri ? (
    <Image
      source={{ uri }}
      style={{ width: '100%', height: '100%' }}
      resizeMode="stretch"
    />
  ) : null;
}
function Overlay({
  m,
  z,
  selected,
}: {
  m: Mark;
  z: number;
  selected: boolean;
}) {
  const w = m.w * z,
    h = m.h * z,
    color = m.color || '#123D69',
    v = m.value,
    typed = ['text', 'initial', 'date', 'choice'].includes(m.type);
  return (
    <View
      style={{
        position: 'absolute',
        left: m.x * z,
        top: m.y * z,
        width: w,
        height: h,
        borderWidth: selected ? 2 : 1,
        borderColor: selected
          ? '#EF922E'
          : m.readonly
          ? 'transparent'
          : '#16877888',
        backgroundColor:
          m.type === 'highlight' && v
            ? '#FFCE4955'
            : m.dirty && m.native
            ? 'white'
            : '#0B998510',
        justifyContent: 'center',
      }}
    >
      {v ? (
        typed ? (
          <Text
            numberOfLines={Math.max(1, Math.floor(m.h / m.size))}
            adjustsFontSizeToFit
            allowFontScaling={false}
            style={{
              textAlign: m.align || 'left',
              fontSize: m.size * z,
              color,
              includeFontPadding: false,
            }}
          >
            {v}
          </Text>
        ) : m.type === 'sign' || m.type === 'draw' ? (
          <Ink value={v} w={w} h={h} color={color} />
        ) : m.type === 'image' ? (
          <PhotoMark id={v} />
        ) : m.type !== 'highlight' &&
          (!m.native || m.type !== 'radio' || m.on === v) ? (
          <Text
            allowFontScaling={false}
            style={{
              textAlign: 'center',
              includeFontPadding: false,
              fontSize: h * 0.7,
              color,
            }}
          >
            {m.type === 'check' ? '✓' : m.type === 'radio' ? '●' : '×'}
          </Text>
        ) : null
      ) : null}
    </View>
  );
}
export function Sheet({
  source,
  page,
  n,
  marks = [],
  selected,
  onTap,
  zoom,
  setZoom,
  onMove,
  image = false,
}: {
  source: string;
  page: Page;
  n: number;
  marks?: Mark[];
  selected?: string;
  onTap?: (x: number, y: number, m?: Mark) => void;
  zoom: number;
  setZoom: (z: number) => void;
  onMove?: (m: Mark) => void;
  image?: boolean;
}) {
  const { c, t } = useUI(),
    [size, resize] = useState({ width: 0, height: 0 }),
    [offset, pan] = useState({ x: 0, y: 0 });
  const [drag, move] = useState<Mark>();
  const tile = useTile(source, n, zoom > 1.7 ? 2400 : 1260, image);
  const z =
    Math.min((size.width - 16) / page.w, (size.height - 12) / page.h) * zoom;
  const w = page.w * z,
    h = page.h * z;
  const ox = (size.width - w) / 2 + offset.x,
    oy = (size.height - h) / 2 + offset.y;
  const gesture = useRef({
    x: 0,
    y: 0,
    ox: 0,
    oy: 0,
    pinch: 0,
    zoom: 1,
    moved: false,
    m: undefined as Mark | undefined,
  });
  const here = marks.filter(m => m.page === n);
  useEffect(() => pan({ x: 0, y: 0 }), [n, source, size.width, size.height]);
  useEffect(() => {
    if (zoom === 1) pan({ x: 0, y: 0 });
  }, [zoom]);
  function start(e: GestureResponderEvent) {
    const { locationX: x, locationY: y } = e.nativeEvent;
    const u = (x - ox) / z,
      v = (y - oy) / z;
    const m = here
      .slice()
      .reverse()
      .find(
        f =>
          u >= f.x - 3 &&
          u <= f.x + f.w + 3 &&
          v >= f.y - 3 &&
          v <= f.y + f.h + 3,
      );
    gesture.current = {
      x,
      y,
      ox: offset.x,
      oy: offset.y,
      zoom,
      pinch: 0,
      moved: false,
      m,
    };
  }
  function update(e: GestureResponderEvent) {
    const { touches, locationX: x, locationY: y } = e.nativeEvent;
    const g = gesture.current,
      dx = x - g.x,
      dy = y - g.y;
    if (touches.length > 1) {
      const dist = Math.hypot(
        touches[0].pageX - touches[1].pageX,
        touches[0].pageY - touches[1].pageY,
      );
      g.pinch = g.pinch || dist;
      g.moved = true;
      setZoom(Math.min(5, Math.max(1, (g.zoom * dist) / g.pinch)));
      return;
    }
    if (g.pinch || Math.hypot(dx, dy) < 5) return;
    g.moved = true;
    const m = g.m;
    if (m && selected === m.id && !m.native && onMove) {
      const snap = (a: number, axis: 'x' | 'y') =>
        here.find(f => f.id !== m.id && Math.abs(f[axis] - a) < 3)?.[axis] ?? a;
      move({
        ...m,
        x: Math.max(0, Math.min(page.w - m.w, snap(m.x + dx / z, 'x'))),
        y: Math.max(0, Math.min(page.h - m.h, snap(m.y + dy / z, 'y'))),
      });
    } else {
      const clamp = (value: number, max: number) =>
        Math.sign(value) * Math.min(Math.abs(value), Math.max(0, max));
      pan({
        x: clamp(g.ox + dx, (w - size.width) / 2 + 10),
        y: clamp(g.oy + dy, (h - size.height) / 2 + 10),
      });
    }
  }
  function end() {
    const g = gesture.current;
    if (drag) {
      onMove?.(drag);
      move(undefined);
    }
    if (!g.moved && g.x >= ox && g.y >= oy && g.x <= ox + w && g.y <= oy + h)
      onTap?.((g.x - ox) / z, (g.y - oy) / z, g.m);
  }
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => resize(e.nativeEvent.layout)}
      style={{
        flex: 1,
        overflow: 'hidden',
        backgroundColor: c.line,
        direction: 'ltr',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {tile.uri === 'error' ? (
        <Btn l={t('Retry preview', 'إعادة المعاينة')} on={tile.retry} />
      ) : !tile.uri || z <= 0 ? (
        <ActivityIndicator color={c.accent} />
      ) : (
        <View
          style={{ width: '100%', height: '100%' }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={start}
          onResponderMove={update}
          onResponderRelease={end}
          onResponderTerminate={() => move(undefined)}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: oy,
              left: ox,
              width: w,
              height: h,
              backgroundColor: '#fff',
              elevation: 2,
            }}
          >
            <Image
              resizeMode="stretch"
              source={{ uri: tile.uri }}
              style={{ width: w, height: h }}
              onError={tile.retry}
            />
            {here.map(m => (
              <Overlay
                key={m.id}
                m={drag?.id === m.id ? drag : m}
                z={z}
                selected={m.id === selected}
              />
            ))}
            {drag && (
              <>
                <View
                  style={{
                    position: 'absolute',
                    left: drag.x * z,
                    top: 0,
                    bottom: 0,
                    width: 1,
                    backgroundColor: '#ee9833',
                  }}
                />
                <View
                  style={{
                    position: 'absolute',
                    top: drag.y * z,
                    left: 0,
                    right: 0,
                    height: 1,
                    backgroundColor: '#ee9833',
                  }}
                />
              </>
            )}
          </View>
          {drag && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: 160,
                height: 80,
                borderColor: '#EDAB53',
                borderWidth: 2,
                overflow: 'hidden',
                borderRadius: 14,
                backgroundColor: 'white',
                left: Math.min(
                  size.width - 168,
                  Math.max(8, ox + drag.x * z - 80),
                ),
                top:
                  oy + drag.y * z > 108
                    ? oy + drag.y * z - 100
                    : oy + drag.y * z + 50,
              }}
            >
              <Image
                source={{ uri: tile.uri }}
                resizeMode="stretch"
                style={{
                  position: 'absolute',
                  width: w * 2,
                  height: h * 2,
                  left: 78 - drag.x * z * 2,
                  top: 38 - drag.y * z * 2,
                }}
              />
              <View
                style={{
                  position: 'absolute',
                  left: 78,
                  top: 38,
                  width: 100,
                  height: 40,
                  borderLeftWidth: 2,
                  borderTopWidth: 2,
                  borderColor: '#00786B',
                }}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
}
export function Crop({
  source,
  n,
  page,
  m,
}: {
  source: string;
  n: number;
  page: Page;
  m: Mark;
}) {
  const { uri } = useTile(source, n, 1200);
  const [width, setWidth] = useState(300);
  const factor = Math.min(2, width / (m.w + 56), 100 / (m.h + 30));
  return (
    <View
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{
        height: 100,
        overflow: 'hidden',
        direction: 'ltr',
        backgroundColor: '#fff',
      }}
    >
      {!!uri && uri !== 'error' && (
        <Image
          source={{ uri }}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            width: page.w * factor,
            height: page.h * factor,
            left: width / 2 - (m.x + m.w / 2) * factor,
            top: 50 - (m.y + m.h / 2) * factor,
          }}
        />
      )}
      <View
        style={{
          position: 'absolute',
          left: (width - m.w * factor) / 2,
          top: 50 - (m.h * factor) / 2,
          width: m.w * factor,
          height: m.h * factor,
          borderWidth: 1.5,
          borderColor: '#00766A',
          backgroundColor: '#00BAA31C',
        }}
      />
    </View>
  );
}
export function Corners({
  p,
  set,
  drag,
}: {
  p: Photo;
  set: (p: Photo) => void;
  drag: (active: boolean) => void;
}) {
  const [w, width] = useState(0),
    h = (w * p.h) / p.w,
    points = p.points;
  const base = useRef({ x: 0, y: 0, pt: [] as number[] });
  const coords = [0, 1, 2, 3].map(i => ({
    x: points[i * 2] * w,
    y: points[i * 2 + 1] * h,
  }));
  return (
    <View style={{ padding: 20, direction: 'ltr' }}>
      <View
        onLayout={e => width(e.nativeEvent.layout.width)}
        style={{ width: '100%', aspectRatio: p.w / p.h }}
      >
        <Image
          source={{ uri: p.uri }}
          style={{ width: '100%', height: '100%' }}
          resizeMode="stretch"
        />
        {coords.map((a, i) => line(a, coords[(i + 1) % 4], '#00E5B8', 3, i))}
        {coords.map((a, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: a.x - 24,
              top: a.y - 24,
              width: 48,
              height: 48,
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderRelease={() => drag(false)}
            onResponderTerminate={() => drag(false)}
            onResponderGrant={e => {
              drag(true);
              base.current = {
                x: e.nativeEvent.pageX,
                y: e.nativeEvent.pageY,
                pt: [...points],
              };
            }}
            onResponderMove={e => {
              let b = base.current,
                values = [...b.pt];
              values[i * 2] = Math.min(
                1,
                Math.max(0, b.pt[i * 2] + (e.nativeEvent.pageX - b.x) / w),
              );
              values[i * 2 + 1] = Math.min(
                1,
                Math.max(0, b.pt[i * 2 + 1] + (e.nativeEvent.pageY - b.y) / h),
              );
              set({ ...p, points: values });
            }}
          >
            <View
              style={{
                width: 23,
                height: 23,
                borderWidth: 3,
                borderColor: '#00786C',
                backgroundColor: 'white',
                borderRadius: 15,
              }}
            />
          </View>
        ))}
      </View>
    </View>
  );
}
