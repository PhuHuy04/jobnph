import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import { SectionTitle } from '@/components/ui/section';

/** Khung chung cho trang chính sách / điều khoản: tiêu đề, ngày cập nhật, mục lục theo section. */
export function LegalLayout({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Card as="article" className="p-5 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">Cập nhật lần cuối: {updated}</p>
        <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700 [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
        <p className="mt-8 border-t border-slate-100 pt-4 text-sm text-slate-500">
          Xem thêm: <Link to="/chinh-sach-bao-mat" className="text-brand-700 underline">Chính sách bảo mật</Link> ·{' '}
          <Link to="/dieu-khoan-su-dung" className="text-brand-700 underline">Điều khoản sử dụng</Link>
        </p>
      </Card>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <SectionTitle as="h2" size="sm">{title}</SectionTitle>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
