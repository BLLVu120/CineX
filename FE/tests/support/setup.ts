import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { queryClient } from '@/services/queryClient';
import { fakeApi } from './fakeApi';

// Trang được lazy-load: khi chạy song song kèm coverage, lần tải đầu có thể quá 1 giây mặc định.
configure({ asyncUtilTimeout: 5000 });

// jsdom không có các API trình duyệt này.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
Element.prototype.scrollIntoView = vi.fn();
Element.prototype.scrollBy = vi.fn() as unknown as typeof Element.prototype.scrollBy;
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
})) as unknown as typeof window.matchMedia;
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
URL.createObjectURL ??= vi.fn(() => 'blob:preview');
URL.revokeObjectURL ??= vi.fn();

// React Router tạo `new Request(url, { signal })` khi điều hướng; Request của Node (undici) không
// nhận AbortSignal của jsdom. Bỏ signal đi (test không huỷ điều hướng).
const NodeRequest = globalThis.Request;
globalThis.Request = class extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, init?.signal ? { ...init, signal: undefined } : init);
  }
} as typeof Request;

beforeEach(() => {
  fakeApi.reset();
  // Tiêu đề cũ không được làm test sau "pass nhầm".
  document.title = '';
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  localStorage.clear();
  sessionStorage.clear();
  vi.useRealTimers();
});
