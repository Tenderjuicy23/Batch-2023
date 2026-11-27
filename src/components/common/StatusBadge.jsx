import { CheckCircle2, Clock, XCircle, Shield, Ban, Loader2 } from 'lucide-react';

const STATUS_STYLES = {
  approved: {
    label: 'Approved',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    icon: CheckCircle2,
  },
  pending: {
    label: 'Pending Review',
    className: 'bg-amber-50 text-amber-800 border border-amber-200',
    icon: Clock,
  },
  processing: {
    label: 'Publishing…',
    className: 'bg-royal-50 text-royal-800 border border-royal-200',
    icon: Loader2,
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-rose-50 text-rose-700 border border-rose-200',
    icon: XCircle,
  },
  suspended: {
    label: 'Suspended',
    className: 'bg-slate-100 text-slate-700 border border-slate-300',
    icon: Ban,
  },
  admin: {
    label: 'Administrator',
    className: 'bg-royal-900 text-white border border-royal-900',
    icon: Shield,
  },
  contributor: {
    label: 'Batchmate',
    className: 'bg-royal-50 text-royal-800 border border-royal-200',
    icon: CheckCircle2,
  },
  open: {
    label: 'Open',
    className: 'bg-amber-50 text-amber-800 border border-amber-200',
    icon: Clock,
  },
  applied: {
    label: 'Applied',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    icon: CheckCircle2,
  },
  dismissed: {
    label: 'Dismissed',
    className: 'bg-slate-100 text-slate-600 border border-slate-200',
    icon: XCircle,
  },
};

export default function StatusBadge({ status, labelOverride }) {
  const cfg = STATUS_STYLES[status] || {
    label: status || 'Unknown',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
    icon: Clock,
  };
  const Icon = cfg.icon;

  return (
    <span className={`badge-pill ${cfg.className}`}>
      <Icon className={`h-3.5 w-3.5 ${status === 'processing' ? 'animate-spin' : ''}`} />
      <span>{labelOverride || cfg.label}</span>
    </span>
  );
}
