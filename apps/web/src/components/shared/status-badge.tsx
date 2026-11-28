import type { ApplicationStatus, CompanyVerifyStatus, JobStatus } from '@/api/schemas/enums';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { applicationStatusTone } from '@/lib/application-status';
import { labels } from '@/lib/labels';

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge tone={applicationStatusTone[status]}>{labels.applicationStatus[status]}</Badge>;
}

const jobTone: Record<JobStatus, BadgeTone> = {
  DRAFT: 'slate',
  PENDING: 'yellow',
  PUBLISHED: 'green',
  REJECTED: 'red',
  CLOSED: 'slate',
  EXPIRED: 'slate',
};
export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <Badge tone={jobTone[status]}>{labels.jobStatus[status]}</Badge>;
}

const companyTone: Record<CompanyVerifyStatus, BadgeTone> = { PENDING: 'yellow', VERIFIED: 'green', REJECTED: 'red' };
export function CompanyStatusBadge({ status }: { status: CompanyVerifyStatus }) {
  return <Badge tone={companyTone[status]}>{labels.companyStatus[status]}</Badge>;
}
