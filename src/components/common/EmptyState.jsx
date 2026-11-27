import { Camera } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Camera,
  title,
  description,
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/80 px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-royal-50 text-royal-800">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-5 font-serif text-xl font-semibold text-navy-900">{title}</h3>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
