import { LogoMark } from './Logo';

export function PageLoader({ fullScreen }: { fullScreen?: boolean }) {
  return (
    <div
      className={
        fullScreen
          ? 'flex min-h-screen items-center justify-center'
          : 'flex min-h-[50vh] items-center justify-center'
      }
    >
      <div className="flex flex-col items-center gap-4" role="status" aria-label="Đang tải">
        <LogoMark className="h-12 w-12 animate-pulse rounded-2xl" />
        <div className="h-1 w-24 overflow-hidden rounded-full bg-contrast/10">
          <div
            className="h-full w-1/2 animate-[shimmer_1.2s_infinite] rounded-full bg-primary"
            style={{ transform: 'translateX(-100%)' }}
          />
        </div>
      </div>
    </div>
  );
}
