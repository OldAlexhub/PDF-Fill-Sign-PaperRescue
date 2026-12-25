import { NativeModules } from 'react-native';
export async function call<R = boolean>(
  op: string,
  data: object = {},
): Promise<R> {
  const raw = await NativeModules.Paper.request(op, JSON.stringify(data));
  return JSON.parse(raw).result as R;
}
export type Run = (task: () => Promise<void>, show?: boolean) => void;
