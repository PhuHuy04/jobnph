import { Dialog } from '@/components/ui/dialog';

/** TẠM (Task 7): bản đầy đủ ở Task 8. */
export function ApplyDialog({ job, open, onOpenChange }: { job: { id: number; title: string }; open: boolean; onOpenChange: (o: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange} title={`Ứng tuyển: ${job.title}`} />;
}
