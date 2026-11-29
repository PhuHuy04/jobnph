import { useEffect, useRef } from 'react';

/**
 * Thanh cuộn ngang trên điện thoại (menu quản lý, tab lọc):
 * - đặt data-more-left / data-more-right khi còn mục bị khuất → CSS làm mờ mép tương ứng (class scroll-hints);
 * - cuộn mục đang chọn ([aria-current=page] hoặc [aria-pressed=true]) vào giữa để không bị khuất.
 */
export function useScrollHints<T extends HTMLElement>(activeKey?: unknown) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      el.toggleAttribute('data-more-left', el.scrollLeft > 2);
      el.toggleAttribute('data-more-right', el.scrollLeft < max - 2);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro?.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    const active = el?.querySelector<HTMLElement>('[aria-current="page"], [aria-pressed="true"]');
    if (!el || !active || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2 });
  }, [activeKey]);

  return ref;
}
