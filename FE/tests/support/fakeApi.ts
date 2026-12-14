import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { apiClient } from '@/services/apiClient';

/**
 * Backend giả cho test: thay adapter của apiClient, trả dữ liệu theo phương thức + đường dẫn.
 * Interceptor thật của apiClient vẫn chạy (gắn token, chuẩn hoá lỗi).
 */
export interface FakeRequest {
  method: string;
  url: string;
  params: Record<string, unknown>;
  body: unknown;
  headers: Record<string, unknown>;
}

/** Trả `reply(status, data)` để giả lỗi HTTP; giá trị khác là body của phản hồi 200. */
export interface FakeReply {
  __reply: true;
  status: number;
  data: unknown;
}

export const reply = (status: number, data?: unknown): FakeReply => ({
  __reply: true,
  status,
  data,
});

/** Lỗi theo dạng ProblemDetails của BE. */
export const problem = (
  status: number,
  detail: string,
  code = 'error',
  errors?: Record<string, string[]>,
) => reply(status, { title: detail, detail, status, code, errors });

type Handler = (req: FakeRequest, match: RegExpMatchArray) => unknown;

interface Route {
  method: string;
  pattern: RegExp;
  handler: Handler;
}

let routes: Route[] = [];
const calls: FakeRequest[] = [];

/** `:id` chỉ khớp số (để `/api/movies/home` không rơi vào `/api/movies/:id`); tham số khác khớp một đoạn. */
function toPattern(path: string | RegExp): RegExp {
  if (path instanceof RegExp) return path;
  const escaped = path
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/:(\w+)/g, (_m, name: string) => (name === 'id' ? '(\\d+)' : '([^/?]+)'));
  return new RegExp(`^${escaped}$`);
}

function parseBody(data: unknown): unknown {
  if (typeof data !== 'string') return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}

apiClient.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
  const method = (config.method ?? 'get').toUpperCase();
  const [path, query] = (config.url ?? '').split('?');
  const params: Record<string, unknown> = { ...(config.params ?? {}) };
  new URLSearchParams(query ?? '').forEach((v, k) => (params[k] = v));
  const request: FakeRequest = {
    method,
    url: path!,
    params,
    body: parseBody(config.data),
    headers: Object.fromEntries(Object.entries(config.headers ?? {})),
  };
  calls.push(request);

  // Route đăng ký sau thắng route trước (test ghi đè dữ liệu mặc định).
  const route = [...routes].reverse().find((r) => r.method === method && r.pattern.test(path!));
  if (!route) throw new Error(`fakeApi: chưa có route cho ${method} ${path}`);
  const result = await route.handler(request, path!.match(route.pattern)!);
  const isReply = typeof result === 'object' && result !== null && '__reply' in result;
  const status = isReply ? (result as FakeReply).status : result === undefined ? 204 : 200;
  const data = isReply ? (result as FakeReply).data : result;
  const response: AxiosResponse = {
    data,
    status,
    statusText: String(status),
    headers: new AxiosHeaders(),
    config,
  };
  if (status >= 400) {
    throw new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, {}, response);
  }
  return response;
};

/** Đăng ký phản hồi: hàm (nhận request) hoặc dữ liệu cố định. */
function on(method: string, path: string | RegExp, handler: Handler): void;
function on(method: string, path: string | RegExp, data: unknown): void;
function on(method: string, path: string | RegExp, handler: unknown): void {
  routes.push({
    method: method.toUpperCase(),
    pattern: toPattern(path),
    handler: typeof handler === 'function' ? (handler as Handler) : () => handler,
  });
}

export const fakeApi = {
  on,
  get calls(): readonly FakeRequest[] {
    return calls;
  },
  /** Các request khớp phương thức + đường dẫn (dùng để kiểm tra body/params gửi lên). */
  callsTo(method: string, path: string | RegExp): FakeRequest[] {
    const pattern = toPattern(path);
    return calls.filter((c) => c.method === method.toUpperCase() && pattern.test(c.url));
  },
  reset(): void {
    routes = [];
    calls.length = 0;
  },
};
