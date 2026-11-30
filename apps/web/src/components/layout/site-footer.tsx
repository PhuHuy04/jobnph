import { Link } from 'react-router';
import { Logo } from './logo';

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-900 text-slate-300">
      <div className="mx-auto grid grid-cols-1 max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div className="space-y-3">
          <Logo light />
          <p className="text-sm">Nền tảng kết nối ứng viên và nhà tuyển dụng.</p>
        </div>
        <nav className="space-y-2 text-sm" aria-label="Dành cho ứng viên">
          <p className="font-semibold text-white">Ứng viên</p>
          <Link to="/viec-lam" className="block hover:text-white">Tìm việc làm</Link>
          <Link to="/cong-ty" className="block hover:text-white">Danh sách công ty</Link>
        </nav>
        <nav className="space-y-2 text-sm" aria-label="Dành cho nhà tuyển dụng">
          <p className="font-semibold text-white">Nhà tuyển dụng</p>
          <Link to="/dang-ky?vai-tro=nha-tuyen-dung" className="block hover:text-white">Đăng tin tuyển dụng</Link>
        </nav>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs">
        <p>Dự án học tập, lấy cảm hứng từ TopCV</p>
        <nav aria-label="Pháp lý" className="mt-2 flex justify-center gap-4">
          <Link to="/chinh-sach-bao-mat" className="hover:text-white">Chính sách bảo mật</Link>
          <Link to="/dieu-khoan-su-dung" className="hover:text-white">Điều khoản sử dụng</Link>
        </nav>
        <p className="mt-1 text-slate-400">© 2026 JobNPH · Bài cuối khóa Fullstack F8</p>
      </div>
    </footer>
  );
}
