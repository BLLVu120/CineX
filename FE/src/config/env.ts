/** Gốc API. Để trống khi dev: request đi cùng origin và Vite proxy sang BE. */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export const APP_NAME = 'CineX';
