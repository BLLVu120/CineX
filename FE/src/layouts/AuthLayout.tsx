import { Link, Outlet, ScrollRestoration } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { imageUrl } from '@/utils/media';

const collage = [
  'interstellar.jpg',
  'dark_knight.jpg',
  'inception.jpg',
  'lalaland.jpg',
  'avatar3.jpg',
  'matrix.jpg',
  'spiderman.jpg',
  'Mickey17.jpg',
  'frozen2.jpg',
];

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden lg:block">
        <div className="absolute inset-0 grid -rotate-6 scale-125 grid-cols-3 gap-4 opacity-60">
          {collage.map((src) => (
            <img
              key={src}
              src={imageUrl(src)}
              alt=""
              className="aspect-[2/3] w-full rounded-2xl object-cover"
              loading="lazy"
            />
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/70 to-canvas/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-canvas" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Logo />
          <div className="max-w-xl">
            <h2 className="text-4xl font-extrabold leading-tight xl:text-5xl">
              Màn ảnh lớn,
              <br />
              <span className="whitespace-nowrap">trải nghiệm trọn vẹn.</span>
            </h2>
            <p className="mt-4 max-w-md text-base text-ink-soft">
              Hàng trăm suất chiếu mỗi tuần, chọn ghế yêu thích và thanh toán chỉ trong vài giây.
            </p>
          </div>
        </div>
      </aside>
      <main className="relative flex flex-col px-5 py-8 sm:px-10">
        <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative lg:hidden">
          <Logo />
        </div>
        <div className="relative mx-auto flex w-full max-w-form flex-1 flex-col justify-center py-10">
          {/* Nút về trang chủ nằm ngay trên tiêu đề form. */}
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-2 self-start text-sm text-muted transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Trang chủ
          </Link>
          <Outlet />
        </div>
      </main>
      <ScrollRestoration />
    </div>
  );
}
