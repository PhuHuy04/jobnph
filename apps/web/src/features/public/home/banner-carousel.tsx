import { BadgeCheck, ChevronLeft, ChevronRight, Download, FileText, LayoutGrid, MousePointerClick, ShieldCheck, Sparkles, TrendingUp, Zap } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button-variants';
import { useCategories } from '@/hooks/use-catalog';
import { cn } from '@/lib/cn';

type Slide = { key: string; eyebrow: string; title: ReactNode; text: string; chips: [ReactNode, string][]; cta: string; to: string; bg: string; art: ReactNode };
export const BANNER_ROTATE_MS = 5000;

/**
 * Banner chạy ở trang chủ: 3 slide giới thiệu tính năng, tự chuyển sau 5 giây, dừng khi di chuột.
 * Khung cao cố định (mọi slide bằng nhau): nút trước/sau và chấm chỉ số không bao giờ đổi chỗ khi chuyển slide.
 */
export function BannerCarousel() {
  const categories = useCategories();
  const itId = categories.data?.find((c) => c.name === 'Công nghệ thông tin')?.id;
  const slides: Slide[] = [
    {
      key: 'cv',
      eyebrow: 'Miễn phí cho ứng viên',
      title: (
        <>
          Tạo CV ấn tượng <span className="text-accent-500">chỉ trong 5 phút</span>
        </>
      ),
      text: '3 mẫu thiết kế được nhà tuyển dụng ưa chuộng, xem trước trực tiếp và tải PDF chuẩn tiếng Việt.',
      chips: [
        [<FileText key="i" />, '3 mẫu CV'],
        [<Download key="i" />, 'Tải PDF chuẩn'],
        [<MousePointerClick key="i" />, 'Ứng tuyển 1 chạm'],
      ],
      cta: 'Tạo CV ngay',
      to: '/ung-vien/cv/tao',
      bg: 'from-brand-50 via-white to-accent-50',
      art: <CvArt />,
    },
    {
      key: 'it',
      eyebrow: 'Việc làm công nghệ',
      title: (
        <>
          Việc làm IT <span className="text-brand-600">lương hấp dẫn</span> mỗi ngày
        </>
      ),
      text: 'Backend, Frontend, Data, Tester… từ các công ty công nghệ đã được JobNPH xác minh mã số thuế.',
      chips: [
        [<BadgeCheck key="i" />, 'Công ty xác minh'],
        [<TrendingUp key="i" />, 'Lương minh bạch'],
        [<Zap key="i" />, 'Phản hồi nhanh'],
      ],
      cta: 'Khám phá ngay',
      to: itId ? `/viec-lam?categoryId=${itId}` : '/viec-lam',
      bg: 'from-sky-50 via-white to-brand-50',
      art: <CodeArt />,
    },
    {
      key: 'employer',
      eyebrow: 'Dành cho nhà tuyển dụng',
      title: (
        <>
          Đăng tin miễn phí, <span className="text-emerald-600">tìm đúng người</span>
        </>
      ),
      text: 'Tin được duyệt trong ngày. Quản lý ứng viên bằng bảng kéo thả, hẹn phỏng vấn và theo dõi số liệu theo thời gian thực.',
      chips: [
        [<ShieldCheck key="i" />, 'Duyệt trong ngày'],
        [<LayoutGrid key="i" />, 'Bảng kéo thả'],
        [<Sparkles key="i" />, 'Thống kê realtime'],
      ],
      cta: 'Đăng tin tuyển dụng',
      to: '/dang-ky',
      bg: 'from-emerald-50 via-white to-sky-50',
      art: <BoardArt />,
    },
  ];
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (paused || reduce) return;
    const t = window.setTimeout(() => setI((x) => (x + 1) % slides.length), BANNER_ROTATE_MS);
    return () => window.clearTimeout(t);
  }, [i, paused, slides.length]);
  const s = slides[i]!;
  const go = (d: number) => setI((x) => (x + d + slides.length) % slides.length);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Giới thiệu JobNPH"
      className={cn('relative h-[23rem] overflow-hidden rounded-2xl bg-gradient-to-br shadow-sm sm:h-[22rem] md:h-[21rem]', s.bg)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div key={s.key} className="fade-in grid h-full grid-cols-1 items-center gap-4 p-6 pb-14 sm:p-8 sm:pb-14 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" aria-roledescription="slide" aria-label={`${i + 1} / ${slides.length}`}>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{s.eyebrow}</p>
          <h2 className="mt-2 line-clamp-2 text-2xl leading-tight font-extrabold text-slate-900 lg:text-[1.75rem]">{s.title}</h2>
          <p className="mt-2 line-clamp-3 text-sm text-slate-600 sm:line-clamp-2 sm:text-base">{s.text}</p>
          <ul className="mt-3 flex max-h-[4.25rem] flex-wrap gap-2 overflow-hidden sm:max-h-8">
            {s.chips.map(([icon, label]) => (
              <li key={label} className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 [&>svg]:size-4 [&>svg]:text-brand-600">
                {icon}
                {label}
              </li>
            ))}
          </ul>
          <Link to={s.to} className={buttonVariants({ variant: 'accent', className: 'mt-4' })}>
            {s.cta} →
          </Link>
        </div>
        <div className="hidden md:block lg:hidden xl:block" aria-hidden="true">
          {s.art}
        </div>
      </div>
      <div className="absolute right-4 bottom-3 left-6 flex items-center justify-between gap-2 sm:left-8">
        <div className="flex items-center gap-2">
          {slides.map((x, k) => (
            <button
              key={x.key}
              type="button"
              aria-label={`Banner ${k + 1}`}
              aria-current={k === i}
              onClick={() => setI(k)}
              className={cn('h-1.5 rounded-full transition-all', k === i ? 'w-6 bg-brand-600' : 'w-3 bg-slate-300 hover:bg-slate-400')}
            />
          ))}
        </div>
        <div className="hidden gap-2 sm:flex">
          <button type="button" aria-label="Banner trước" onClick={() => go(-1)} className="flex size-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow ring-1 ring-slate-200 hover:bg-white">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Banner sau" onClick={() => go(1)} className="flex size-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow ring-1 ring-slate-200 hover:bg-white">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------- Hình minh họa vẽ bằng HTML/CSS (không dùng ảnh ngoài) ---------- */

function CvArt() {
  return (
    <div className="relative mx-auto h-64 w-full max-w-sm">
      <div className="absolute top-4 left-8 h-56 w-44 -rotate-6 rounded-xl bg-white p-4 shadow-xl ring-1 ring-slate-200">
        <div className="flex items-center gap-2">
          <span className="size-9 rounded-full bg-brand-200" />
          <div className="space-y-1">
            <div className="h-2 w-20 rounded bg-slate-800" />
            <div className="h-1.5 w-14 rounded bg-accent-400" />
          </div>
        </div>
        {[0, 1, 2].map((k) => (
          <div key={k} className="mt-4 space-y-1.5">
            <div className="h-1.5 w-12 rounded bg-brand-600" />
            <div className="h-1.5 w-full rounded bg-slate-200" />
            <div className="h-1.5 w-5/6 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="absolute top-10 right-6 h-52 w-40 rotate-6 rounded-xl bg-brand-800 p-4 shadow-xl">
        <div className="h-2 w-16 rounded bg-white/90" />
        <div className="mt-2 h-1.5 w-10 rounded bg-accent-400" />
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="mt-3 h-1.5 rounded bg-white/25" style={{ width: `${90 - k * 12}%` }} />
        ))}
      </div>
      <div className="absolute bottom-2 left-24 flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-semibold text-emerald-700 shadow-lg ring-1 ring-emerald-100">
        <Download className="size-4" /> CV_Nguyen_Van_A.pdf
      </div>
    </div>
  );
}

function CodeArt() {
  const bars = [40, 65, 52, 80, 70, 95];
  return (
    <div className="relative mx-auto h-64 w-full max-w-sm">
      <div className="absolute top-2 left-0 w-72 rounded-xl bg-slate-900 p-4 font-mono text-[11px] leading-5 shadow-xl">
        <div className="mb-2 flex gap-1.5">
          <span className="size-2.5 rounded-full bg-red-400" />
          <span className="size-2.5 rounded-full bg-amber-400" />
          <span className="size-2.5 rounded-full bg-emerald-400" />
        </div>
        <p className="text-sky-300">
          const <span className="text-white">job</span> = <span className="text-amber-300">await</span> find(<span className="text-emerald-300">'backend'</span>);
        </p>
        <p className="text-slate-400">// 2.000+ việc làm đang tuyển</p>
        <p className="text-sky-300">
          apply(<span className="text-white">job</span>, <span className="text-emerald-300">cv</span>);
        </p>
        <p className="text-accent-300">✓ Đã gửi hồ sơ</p>
      </div>
      <div className="absolute right-2 bottom-2 w-48 rounded-xl bg-white p-3 shadow-xl ring-1 ring-slate-200">
        <p className="text-[11px] font-semibold text-slate-500">Lương IT trung bình</p>
        <div className="mt-2 flex h-20 items-end gap-2">
          {bars.map((h, k) => (
            <span key={k} className={cn('flex-1 rounded-t', k === bars.length - 1 ? 'bg-brand-600' : 'bg-brand-200')} style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function BoardArt() {
  const cols = [
    { name: 'Đã nộp', color: 'bg-slate-300', n: 3 },
    { name: 'Phù hợp', color: 'bg-sky-400', n: 2 },
    { name: 'Phỏng vấn', color: 'bg-emerald-500', n: 1 },
  ];
  return (
    <div className="mx-auto flex h-64 w-full max-w-sm items-start gap-3 pt-4">
      {cols.map((c, k) => (
        <div key={c.name} className="flex-1 rounded-xl bg-white/80 p-2 shadow-lg ring-1 ring-slate-200" style={{ marginTop: k * 14 }}>
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <span className={cn('size-2 rounded-full', c.color)} />
            {c.name}
          </div>
          {Array.from({ length: c.n }, (_, j) => (
            <div key={j} className="mb-2 flex items-center gap-2 rounded-lg bg-white p-2 shadow-sm ring-1 ring-slate-100">
              <span className={cn('size-5 shrink-0 rounded-full', ['bg-brand-200', 'bg-accent-200', 'bg-emerald-200'][(j + k) % 3])} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="h-1.5 w-full rounded bg-slate-300" />
                <div className="h-1.5 w-2/3 rounded bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
