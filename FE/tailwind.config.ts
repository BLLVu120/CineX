import type { Config } from 'tailwindcss';

/**
 * CineX design tokens (giao diện tối kiểu rạp chiếu).
 * Dùng tên token trong component, không viết mã màu trực tiếp.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Giá trị RGB nằm trong biến CSS (src/index.css).
      colors: {
        primary: {
          DEFAULT: '#FF2C1F',
          hover: '#E5241A',
          foreground: '#FFFFFF',
          soft: 'rgb(255 44 31 / 0.14)',
        },
        gold: { DEFAULT: 'rgb(var(--gold) / <alpha-value>)', soft: 'rgb(var(--gold) / 0.14)' },
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          raised: 'rgb(var(--surface-raised) / <alpha-value>)',
          hover: 'rgb(var(--surface-hover) / <alpha-value>)',
        },
        border: {
          DEFAULT: 'rgb(var(--border) / <alpha-value>)',
          strong: 'rgb(var(--border-strong) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          soft: 'rgb(var(--ink-soft) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'rgb(var(--muted) / <alpha-value>)',
          subtle: 'rgb(var(--muted-subtle) / <alpha-value>)',
        },
        /** Trắng: lớp phủ mờ trên nền (vd bg-contrast/5) và chữ trên nền màu/ảnh. */
        contrast: 'rgb(var(--contrast) / <alpha-value>)',
        /** Lớp tối phủ lên nội dung (vd bg-scrim/70). */
        scrim: 'rgb(var(--scrim) / <alpha-value>)',
        brand: {
          from: 'rgb(var(--brand-from) / <alpha-value>)',
          to: 'rgb(var(--brand-to) / <alpha-value>)',
        },
        series: {
          1: 'rgb(var(--series-1) / <alpha-value>)',
          2: 'rgb(var(--series-2) / <alpha-value>)',
          3: 'rgb(var(--series-3) / <alpha-value>)',
          4: 'rgb(var(--series-4) / <alpha-value>)',
          5: 'rgb(var(--series-5) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--success) / <alpha-value>)',
          soft: 'rgb(var(--success) / 0.14)',
        },
        warning: {
          DEFAULT: 'rgb(var(--warning) / <alpha-value>)',
          soft: 'rgb(var(--warning) / 0.14)',
        },
        danger: {
          DEFAULT: 'rgb(var(--danger) / <alpha-value>)',
          soft: 'rgb(var(--danger) / 0.14)',
        },
        info: { DEFAULT: 'rgb(var(--info) / <alpha-value>)', soft: 'rgb(var(--info) / 0.14)' },
        violet: {
          DEFAULT: 'rgb(var(--violet) / <alpha-value>)',
          soft: 'rgb(var(--violet) / 0.14)',
        },
        seat: {
          regular: 'rgb(var(--seat-regular) / <alpha-value>)',
          vip: 'rgb(var(--seat-vip) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '18px', field: '12px' },
      boxShadow: {
        card: '0 1px 0 0 rgb(255 255 255 / 0.04) inset, 0 8px 24px -12px rgb(0 0 0 / var(--shadow-card))',
        overlay: '0 24px 64px -16px rgb(0 0 0 / var(--shadow-overlay))',
        glow: '0 10px 40px -10px rgb(255 44 31 / 0.55)',
        'glow-lift': '0 20px 40px -12px rgb(255 44 31 / 0.45)',
      },
      spacing: { sidebar: '264px' },
      maxWidth: { form: '440px' },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'rise-in': {
          from: { opacity: '0', transform: 'translate3d(0, 14px, 0)' },
          to: { opacity: '1', transform: 'none' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'none' },
        },
        'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
        'ken-burns': { from: { transform: 'scale(1.04)' }, to: { transform: 'scale(1.14)' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-in': 'fade-in 200ms ease-out',
        'rise-in': 'rise-in 500ms cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'scale-in': 'scale-in 180ms ease-out',
        'slide-in-left': 'slide-in-left 220ms ease-out',
        'ken-burns': 'ken-burns 14s ease-out both',
        shimmer: 'shimmer 1.6s infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
