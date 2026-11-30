import { Briefcase, MapPin } from 'lucide-react';
import { Link } from 'react-router';
import type { CompanyCard as CompanyCardData } from '@/api/schemas/companies';
import { formatNumber, shortProvince } from '@/lib/format';
import { labels } from '@/lib/labels';
import { CompanyLogo } from './company-logo';

export function CompanyCard({ company }: { company: CompanyCardData }) {
  return (
    <Link to={`/cong-ty/${company.slug}`} className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-md">
      <div className="flex items-center gap-3">
        <CompanyLogo name={company.name} url={company.logoUrl} className="size-12 sm:size-14" />
        <h3 className="line-clamp-2 font-semibold text-slate-900 group-hover:text-brand-700">{company.name}</h3>
      </div>
      <div className="mt-3 space-y-1 text-sm text-slate-600">
        {company.provinces[0] && (
          <p className="flex items-center gap-1.5">
            <MapPin className="size-4 text-slate-400" aria-hidden="true" />
            {company.provinces.map(shortProvince).join(', ')}
          </p>
        )}
        {company.size && <p className="text-slate-500">{labels.companySize[company.size]}</p>}
        <p className="flex items-center gap-1.5 font-medium text-brand-700">
          <Briefcase className="size-4" aria-hidden="true" />
          {formatNumber(company.openJobCount)} việc làm đang tuyển
        </p>
      </div>
    </Link>
  );
}
