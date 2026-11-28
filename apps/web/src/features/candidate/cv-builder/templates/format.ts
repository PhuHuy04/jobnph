import type { CvBuilderData } from '../schema';

/** 'YYYY-MM' → 'MM/YYYY'; null → 'Hiện tại'. */
export const monthLabel = (m: string | null | undefined) => (m ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : 'Hiện tại');
export const period = (start?: string, end?: string | null) => (start ? `${monthLabel(start)} – ${monthLabel(end)}` : '');

/** Các mục "thân" CV theo thứ tự chuẩn; mục rỗng không in. */
export function bodySections(d: CvBuilderData) {
  return {
    experiences: d.experiences.map((e) => ({ title: e.position, subtitle: e.company, time: period(e.startDate, e.endDate), body: e.description })),
    educations: d.educations.map((e) => ({ title: e.school, subtitle: e.major, time: period(e.startDate, e.endDate), body: e.description })),
    projects: d.projects.map((p) => ({ title: p.name, subtitle: p.role, time: period(p.startDate, p.endDate), body: p.description, link: p.link })),
  };
}

export const contactLines = (d: CvBuilderData) =>
  [d.personal.email, d.personal.phone, d.personal.address, d.personal.dob ? `Sinh ngày ${d.personal.dob.split('-').reverse().join('/')}` : undefined, d.personal.website].filter(
    (x): x is string => !!x,
  );
