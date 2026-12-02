import React, { useEffect, useState } from 'react';
import { CalendarDays, Clock, History, Radio } from 'lucide-react';
import { api } from '../services/api';
import { BroadcastRecord, ProgrammeRecord } from '../types';

export function ProgrammesPage() {
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.listProgrammes(), api.listBroadcasts(30)])
      .then(([pRes, bRes]) => {
        setProgrammes(pRes.programmes);
        setBroadcasts(bRes.broadcasts);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const upcoming = programmes.filter((p) => p.status === 'upcoming');
  const past = broadcasts.filter((b) => b.status === 'ended');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Programmes &amp; Schedule</h2>
        <p className="text-sm text-slate-400">
          Upcoming DC Live shows and previous broadcast history
        </p>
      </div>

      {loading ? (
        <div className="glass-panel p-8 text-center text-sm text-slate-400">
          Loading schedule...
        </div>
      ) : (
        <>
          <section className="glass-panel p-6 space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-brand-electric" />
              Upcoming Programmes
            </h3>
            {upcoming.length === 0 ? (
              <p className="text-xs text-slate-400">No upcoming programmes scheduled yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {upcoming.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl bg-navy-950/70 border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-brand-purple/20 text-brand-violet font-semibold">
                        {p.category}
                      </span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {p.durationMinutes}m
                      </span>
                    </div>
                    <h4 className="font-bold text-sm">{p.title}</h4>
                    <p className="text-xs text-slate-400">{p.description}</p>
                    <div className="text-xs text-brand-electric">Host: {p.broadcasterName}</div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(p.startTime).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="glass-panel p-6 space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <History className="w-5 h-5 text-brand-violet" />
              Previous Broadcasts
            </h3>
            {past.length === 0 ? (
              <p className="text-xs text-slate-400">No completed broadcasts recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {past.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl bg-navy-950/70 border border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <Radio className="w-4 h-4 text-brand-electric" />
                      <div>
                        <div className="font-bold text-sm">{b.programmeName}</div>
                        <div className="text-slate-400">Host: {b.hostName}</div>
                      </div>
                    </div>
                    <div className="text-slate-300">
                      {new Date(b.startTime).toLocaleString()} •{' '}
                      {Math.round(b.durationSeconds / 60)} min • Peak {b.peakListeners} listeners
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
