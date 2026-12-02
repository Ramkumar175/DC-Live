import React from 'react';

interface AudioMeterProps {
  label: string;
  level: number; // 0..100
}

export function AudioMeter({ label, level }: AudioMeterProps) {
  const segments = 20;
  const activeCount = Math.round((Math.max(0, Math.min(100, level)) / 100) * segments);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono text-brand-electric">{level}%</span>
      </div>
      <div className="flex items-center gap-1 h-3 bg-navy-950 p-1 rounded-md border border-white/10">
        {Array.from({ length: segments }).map((_, idx) => {
          const isActive = idx < activeCount;
          let colorClass = 'bg-brand-live';
          if (idx >= 16) colorClass = 'bg-rose-500';
          else if (idx >= 12) colorClass = 'bg-amber-400';

          return (
            <div
              key={idx}
              className={`flex-1 h-full rounded-sm transition-colors duration-75 ${
                isActive ? colorClass : 'bg-white/10'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
