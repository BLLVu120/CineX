import { Link } from 'react-router-dom';
import { Headphones, MapPin } from 'lucide-react';
import { Logo } from '@/components/Logo';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-contrast/5 bg-contrast/[0.02]">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Nền tảng đặt vé xem phim trực tuyến: chọn suất, chọn ghế, thêm bắp nước và thanh toán
            VNPay chỉ trong vài bước.
          </p>
        </div>
        <div>
          <h4 className="eyebrow mb-4">Khám phá</h4>
          <ul className="space-y-2.5 text-sm text-ink-soft">
            <li>
              <Link to="/movies?tab=now" className="hover:text-ink">
                Đang chiếu
              </Link>
            </li>
            <li>
              <Link to="/movies?tab=soon" className="hover:text-ink">
                Sắp chiếu
              </Link>
            </li>
            <li>
              <Link to="/tickets" className="hover:text-ink">
                Vé của tôi
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="eyebrow mb-4">Hỗ trợ</h4>
          <ul className="space-y-2.5 text-sm text-ink-soft">
            <li className="flex items-center gap-2">
              <Headphones className="h-4 w-4 text-muted" />
              Hotline: 1900 6017
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted" />
              8:00 - 23:00 mỗi ngày
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-contrast/5 py-5 text-center text-xs text-muted">
        © {new Date().getFullYear()} CineX. Dự án cá nhân.
      </div>
    </footer>
  );
}
