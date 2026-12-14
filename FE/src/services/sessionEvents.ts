/** Sự kiện phiên đăng nhập phát ra từ tầng HTTP để AuthProvider xử lý. */
export type SessionEvent = { type: 'expired' };

type Listener = (event: SessionEvent) => void;
const listeners = new Set<Listener>();

export const sessionEvents = {
  emit(event: SessionEvent): void {
    listeners.forEach((listener) => listener(event));
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
