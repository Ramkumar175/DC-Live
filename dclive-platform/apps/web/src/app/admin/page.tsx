'use client';

import React, { useEffect, useState } from 'react';
import { API_URL } from '@/lib/supabase';

export default function AdminPage() {
  const [kpis, setKpis] = useState({
    totalRegisteredUsers: 0,
    activeListeners: 0,
    liveBroadcasts: 0,
    totalStreamingHours: 0,
    currentViewers: 0,
  });

  useEffect(() => {
    fetch(`${API_URL}/api/analytics`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.kpis) setKpis(d.kpis);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">DCLive Admin Dashboard</h1>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          ['Total Users', kpis.totalRegisteredUsers],
          ['Active Listeners', kpis.activeListeners],
          ['Live Broadcasts', kpis.liveBroadcasts],
          ['Streaming Hours', `${kpis.totalStreamingHours}h`],
          ['Current Viewers', kpis.currentViewers],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-2xl bg-[#0B0F1E] border border-white/10 p-5">
            <div className="text-xs text-slate-400">{label}</div>
            <div className="text-2xl font-black text-sky-400 mt-1">{val}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
