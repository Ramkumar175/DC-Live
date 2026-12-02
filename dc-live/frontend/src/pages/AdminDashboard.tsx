import React, { useEffect, useState } from 'react';
import {
  Users,
  Radio,
  Clock,
  Activity,
  Plus,
  Trash2,
  Shield,
  Calendar,
  Megaphone,
  Settings,
  Globe,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  AnnouncementRecord,
  BroadcastRecord,
  BroadcasterRecord,
  ProgrammeRecord,
  SpeakerActivity,
  StationSettings,
} from '../types';

export function AdminDashboard() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<
    'overview' | 'broadcasters' | 'programmes' | 'announcements' | 'settings'
  >('overview');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<{
    totalListeners: number;
    currentLiveListeners: number;
    totalBroadcasts: number;
    totalListeningHours: number;
    activeBroadcaster: {
      name: string;
      programmeName: string;
      status: string;
      startedAt: string;
    } | null;
    streamHealth: { bitrateKbps: number; latencyMs: number; connectionQuality: string } | null;
  } | null>(null);
  const [geoStats, setGeoStats] = useState<Record<string, number>>({});
  const [attendanceLog, setAttendanceLog] = useState<
    Array<{
      id: string;
      broadcastId: string | null;
      displayName: string;
      connectedAt: string;
      disconnectedAt: string | null;
      durationSeconds: number;
      active: boolean;
    }>
  >([]);
  const [analyticsList, setAnalyticsList] = useState<
    Array<{
      id: string;
      broadcastId: string;
      programmeName: string;
      hostName: string;
      date: string;
      durationSeconds: number;
      peakListeners: number;
      averageListeners: number;
      totalListeningHours: number;
      geoBreakdown: Record<string, number>;
    }>
  >([]);
  const [selectedProgrammeFilter, setSelectedProgrammeFilter] = useState<string>('ALL');
  const [transcripts, setTranscripts] = useState<
    Array<{
      id: string;
      broadcastId: string | null;
      speaker: string;
      text: string;
      timestamp: string;
    }>
  >([]);
  const [liveListenersList, setLiveListenersList] = useState<
    Array<{
      id: string;
      name: string;
      connectedAt: string;
      durationSeconds: number;
      listening: boolean;
    }>
  >([]);
  const [speakerActivity, setSpeakerActivity] = useState<SpeakerActivity | null>(null);
  const [broadcasts, setBroadcasts] = useState<BroadcastRecord[]>([]);
  const [broadcasters, setBroadcasters] = useState<BroadcasterRecord[]>([]);
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [settings, setSettings] = useState<StationSettings | null>(null);

  // Forms
  const [newBroadcaster, setNewBroadcaster] = useState({ name: '', email: '', bio: '' });
  const [newProgramme, setNewProgramme] = useState({
    title: '',
    description: '',
    broadcasterName: '',
    startTime: '',
    durationMinutes: 60,
    category: 'Community',
  });
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    message: '',
    priority: 'info' as 'info' | 'important' | 'urgent',
  });

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, broadcastersRes, programmesRes, announcementsRes, settingsRes] =
        await Promise.all([
          api.getAnalytics(),
          api.listBroadcasters(),
          api.listProgrammes(),
          api.listAnnouncements(false),
          api.getSettings(),
        ]);
      setSummary(analyticsRes.summary);
      setGeoStats(analyticsRes.geoStats);
      setAttendanceLog(analyticsRes.attendanceLog || []);
      setAnalyticsList(analyticsRes.analytics || []);
      setLiveListenersList(analyticsRes.liveListenersList || []);
      setSpeakerActivity(analyticsRes.speakerActivity || null);
      setTranscripts(analyticsRes.transcripts || []);
      setBroadcasts(analyticsRes.broadcasts);
      setBroadcasters(broadcastersRes.broadcasters);
      setProgrammes(programmesRes.programmes);
      setAnnouncements(announcementsRes.announcements);
      setSettings(settingsRes.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.role === 'admin') {
      void loadAll();
    } else {
      setLoading(false);
    }
  }, [profile]);

  const formatDuration = (totalSecs: number) => {
    const secs = Math.max(0, Math.round(totalSecs || 0));
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const broadcastMap = new Map(broadcasts.map((b) => [b.id, b]));
  const analyticsByBroadcast = new Map(analyticsList.map((a) => [a.broadcastId, a]));
  const programmeNames = Array.from(new Set(broadcasts.map((b) => b.programmeName)));

  const filteredBroadcasts =
    selectedProgrammeFilter === 'ALL'
      ? broadcasts
      : broadcasts.filter((b) => b.programmeName === selectedProgrammeFilter);

  const filteredAttendance =
    selectedProgrammeFilter === 'ALL'
      ? attendanceLog
      : attendanceLog.filter((item) => {
          const b = item.broadcastId ? broadcastMap.get(item.broadcastId) : undefined;
          return b?.programmeName === selectedProgrammeFilter;
        });

  if (!profile || profile.role !== 'admin') {
    return (
      <div className="glass-panel p-8 text-center space-y-3">
        <Shield className="w-10 h-10 text-brand-purple mx-auto" />
        <h2 className="text-xl font-bold">Admin Access Required</h2>
        <p className="text-sm text-slate-400">
          Please sign in with an authorised DC Live Admin account to manage broadcasters,
          programmes, announcements, and station settings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">DC Live Admin Dashboard</h2>
          <p className="text-sm text-slate-400">
            Station operations, analytics, broadcasters, programmes &amp; settings
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['overview', 'Overview'],
              ['broadcasters', 'Broadcasters'],
              ['programmes', 'Programmes'],
              ['announcements', 'Announcements'],
              ['settings', 'Station Settings'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                tab === id
                  ? 'bg-brand-purple text-white'
                  : 'bg-navy-900 text-slate-300 border border-white/10 hover:bg-navy-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-panel p-8 text-center text-sm text-slate-400">
          Loading dashboard data...
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-panel p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Current Live Listeners</span>
                    <Users className="w-4 h-4 text-brand-live" />
                  </div>
                  <div className="text-3xl font-extrabold mt-2">
                    {summary?.currentLiveListeners ?? 0}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Total cumulative peak: {summary?.totalListeners ?? 0}
                  </div>
                </div>

                <div className="glass-panel p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Total Broadcasts</span>
                    <Radio className="w-4 h-4 text-brand-electric" />
                  </div>
                  <div className="text-3xl font-extrabold mt-2">
                    {summary?.totalBroadcasts ?? 0}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {summary?.activeBroadcaster
                      ? `Live: ${summary.activeBroadcaster.name}`
                      : 'Station currently off air'}
                  </div>
                </div>

                <div className="glass-panel p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Total Listening Hours</span>
                    <Clock className="w-4 h-4 text-brand-violet" />
                  </div>
                  <div className="text-3xl font-extrabold mt-2">
                    {summary?.totalListeningHours ?? 0}h
                  </div>
                </div>

                <div className="glass-panel p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Stream Health</span>
                    <Activity className="w-4 h-4 text-brand-live" />
                  </div>
                  <div className="text-xl font-bold mt-2">
                    {summary?.streamHealth?.connectionQuality || 'Standby'}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {summary?.streamHealth
                      ? `${summary.streamHealth.bitrateKbps} kbps • ${summary.streamHealth.latencyMs} ms`
                      : 'No active stream telemetry'}
                  </div>
                </div>
              </div>

              {/* Live Speaker & Listener Monitor */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-panel p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Activity className="w-4 h-4 text-brand-live" />
                      Live Speaker Monitor
                    </h3>
                    <button
                      type="button"
                      onClick={() => void loadAll()}
                      className="px-2.5 py-1 rounded-lg bg-navy-800 hover:bg-navy-700 border border-white/10 text-[11px] font-semibold"
                    >
                      Refresh Monitor
                    </button>
                  </div>
                  {!speakerActivity ? (
                    <p className="text-xs text-slate-400">
                      No live speaker activity yet. Start a broadcast in Broadcaster Studio.
                    </p>
                  ) : (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 rounded-xl bg-navy-950/70 border border-white/10 flex items-center justify-between">
                        <span className="text-slate-400">Speaking Now</span>
                        <span className="font-bold text-brand-live uppercase">
                          {speakerActivity.activeSpeaker === 'both'
                            ? `${speakerActivity.hostName} & ${speakerActivity.guestName}`
                            : speakerActivity.activeSpeaker === 'host'
                            ? speakerActivity.hostName
                            : speakerActivity.activeSpeaker === 'guest'
                            ? speakerActivity.guestName
                            : 'Silent'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-navy-950/70 border border-white/10">
                          <div className="text-slate-400">{speakerActivity.hostName} (Host)</div>
                          <div className="text-lg font-mono font-bold mt-1">
                            {speakerActivity.hostSpeakingSeconds}s
                          </div>
                          <div className="text-[11px] text-brand-electric">
                            Level: {speakerActivity.hostLevel}%
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-navy-950/70 border border-white/10">
                          <div className="text-slate-400">{speakerActivity.guestName} (Meet)</div>
                          <div className="text-lg font-mono font-bold mt-1">
                            {speakerActivity.guestSpeakingSeconds}s
                          </div>
                          <div className="text-[11px] text-brand-electric">
                            Level: {speakerActivity.guestLevel}%
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="glass-panel p-6 space-y-3">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Users className="w-4 h-4 text-brand-electric" />
                    Currently Connected Listeners ({liveListenersList.length})
                  </h3>
                  {liveListenersList.length === 0 ? (
                    <p className="text-xs text-slate-400">No listeners connected right now.</p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                      {liveListenersList.map((l) => (
                        <div
                          key={l.id}
                          className="p-3 rounded-xl bg-navy-950/70 border border-white/10 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-semibold text-white">{l.name}</div>
                            <div className="text-[11px] text-slate-400">
                              Joined {new Date(l.connectedAt).toLocaleTimeString()} •{' '}
                              {l.durationSeconds}s online
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              l.listening
                                ? 'bg-brand-live/20 text-brand-live'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {l.listening ? 'Listening' : 'On Page'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Geo Stats */}
              <div className="glass-panel p-6">
                <h3 className="font-bold text-sm flex items-center gap-2 mb-3">
                  <Globe className="w-4 h-4 text-brand-electric" />
                  Listener Geographical Statistics (Consented)
                </h3>
                {Object.keys(geoStats).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No consented geographical listener records collected yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {Object.entries(geoStats).map(([region, count]) => (
                      <div
                        key={region}
                        className="p-3 rounded-xl bg-navy-950/70 border border-white/10 flex justify-between text-xs"
                      >
                        <span>{region}</span>
                        <span className="font-bold text-brand-electric">{count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Programme-Wise Filter */}
              <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Programme Filter:
                  </span>
                  <select
                    value={selectedProgrammeFilter}
                    onChange={(e) => setSelectedProgrammeFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-navy-950 border border-white/10 text-xs text-white focus:outline-none focus:border-brand-purple"
                  >
                    <option value="ALL">All Programmes</option>
                    {programmeNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const rows = [
                      ['Programme', 'Viewer Name', 'Joined At', 'Left At', 'Duration', 'Status'],
                      ...filteredAttendance.map((item) => {
                        const prog =
                          (item.broadcastId && broadcastMap.get(item.broadcastId)?.programmeName) ||
                          'DC Live';
                        return [
                          prog,
                          item.displayName,
                          new Date(item.connectedAt).toLocaleString(),
                          item.disconnectedAt
                            ? new Date(item.disconnectedAt).toLocaleString()
                            : 'Online',
                          formatDuration(item.durationSeconds),
                          item.active ? 'Online' : 'Left',
                        ];
                      }),
                    ];
                    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
                    const blob = new Blob([csv], { type: 'text/csv' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = `dc-live-programme-report-${Date.now()}.csv`;
                    a.click();
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-brand-purple hover:bg-brand-violet text-white text-xs font-bold"
                >
                  Export Programme Report (CSV)
                </button>
              </div>

              {/* Viewer Attendance & Duration Log */}
              <div className="glass-panel p-6 overflow-x-auto">
                <h3 className="font-bold text-sm mb-4">
                  Viewer Attendance &amp; Duration Log ({filteredAttendance.length})
                </h3>
                {filteredAttendance.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No viewer sessions recorded yet.
                  </p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-2 pr-4">Programme</th>
                        <th className="py-2 pr-4">Viewer Name</th>
                        <th className="py-2 pr-4">Joined At</th>
                        <th className="py-2 pr-4">Left At</th>
                        <th className="py-2 pr-4">Stay Duration</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredAttendance.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-4 text-brand-electric font-medium">
                            {(item.broadcastId &&
                              broadcastMap.get(item.broadcastId)?.programmeName) ||
                              'DC Live'}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold">{item.displayName}</td>
                          <td className="py-2.5 pr-4 text-slate-400">
                            {new Date(item.connectedAt).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-400">
                            {item.disconnectedAt
                              ? new Date(item.disconnectedAt).toLocaleString()
                              : 'Still listening'}
                          </td>
                          <td className="py-2.5 pr-4 font-mono">
                            {formatDuration(item.durationSeconds)}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                item.active
                                  ? 'bg-brand-live/20 text-brand-live'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {item.active ? 'Online' : 'Left'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Meeting Notes & Speech Transcripts */}
              <div className="glass-panel p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">Meeting Notes &amp; Speech Transcripts</h3>
                  {transcripts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const content = transcripts
                          .map(
                            (t) =>
                              `[${new Date(t.timestamp).toLocaleString()}] ${t.speaker}: ${t.text}`
                          )
                          .join('\n');
                        const blob = new Blob([content], { type: 'text/plain' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `dc-live-notes-${Date.now()}.txt`;
                        a.click();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-brand-purple hover:bg-brand-violet text-white text-xs font-bold"
                    >
                      Download Notes (.txt)
                    </button>
                  )}
                </div>
                {transcripts.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No speech transcripts recorded yet. Enable &ldquo;Live Speech-to-Text
                    Captions&rdquo; in Broadcaster Studio while live.
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {transcripts.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-navy-950/70 border border-white/10 text-xs flex justify-between gap-4"
                      >
                        <div>
                          <span className="font-semibold text-brand-electric">{t.speaker}: </span>
                          <span className="text-slate-200">{t.text}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 whitespace-nowrap">
                          {new Date(t.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Broadcast History */}
              <div className="glass-panel p-6 overflow-x-auto">
                <h3 className="font-bold text-sm mb-4">Programme-Wise Broadcast History</h3>
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-2 pr-4">Programme</th>
                      <th className="py-2 pr-4">Host</th>
                      <th className="py-2 pr-4">Start Time</th>
                      <th className="py-2 pr-4">Duration</th>
                      <th className="py-2 pr-4">Host / Guest Spoke</th>
                      <th className="py-2 pr-4">Peak / Avg</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredBroadcasts.map((b) => {
                      const a = analyticsByBroadcast.get(b.id);
                      const hostSpoke = a?.geoBreakdown?.hostSpeakingSeconds ?? 0;
                      const guestSpoke = a?.geoBreakdown?.guestSpeakingSeconds ?? 0;
                      return (
                        <tr key={b.id}>
                          <td className="py-3 pr-4 font-semibold">{b.programmeName}</td>
                          <td className="py-3 pr-4 text-slate-300">{b.hostName}</td>
                          <td className="py-3 pr-4 text-slate-400">
                            {new Date(b.startTime).toLocaleString()}
                          </td>
                          <td className="py-3 pr-4 font-mono">
                            {formatDuration(b.durationSeconds)}
                          </td>
                          <td className="py-3 pr-4 font-mono text-brand-electric">
                            {formatDuration(hostSpoke)} / {formatDuration(guestSpoke)}
                          </td>
                          <td className="py-3 pr-4 font-mono">
                            {b.peakListeners} / {b.averageListeners}
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 rounded bg-white/10 uppercase text-[10px] font-bold">
                              {b.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'broadcasters' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.createBroadcaster(newBroadcaster);
                  setNewBroadcaster({ name: '', email: '', bio: '' });
                  await loadAll();
                }}
                className="glass-panel p-6 space-y-4"
              >
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Plus className="w-4 h-4 text-brand-electric" />
                  Approve Broadcaster
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={newBroadcaster.name}
                  onChange={(e) => setNewBroadcaster({ ...newBroadcaster, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Google / Firebase Email"
                  value={newBroadcaster.email}
                  onChange={(e) => setNewBroadcaster({ ...newBroadcaster, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <textarea
                  placeholder="Bio / Show focus"
                  value={newBroadcaster.bio}
                  onChange={(e) => setNewBroadcaster({ ...newBroadcaster, bio: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-brand-purple hover:bg-brand-violet font-bold text-sm"
                >
                  Add Broadcaster
                </button>
              </form>

              <div className="lg:col-span-2 glass-panel p-6 space-y-3">
                <h3 className="font-bold text-base">Authorised Broadcasters</h3>
                {broadcasters.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl bg-navy-950/70 border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-sm">{b.name}</div>
                      <div className="text-xs text-slate-400">{b.email}</div>
                    </div>
                    <button
                      onClick={async () => {
                        await api.deleteBroadcaster(b.id);
                        await loadAll();
                      }}
                      className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'programmes' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.createProgramme(newProgramme);
                  setNewProgramme({
                    title: '',
                    description: '',
                    broadcasterName: '',
                    startTime: '',
                    durationMinutes: 60,
                    category: 'Community',
                  });
                  await loadAll();
                }}
                className="glass-panel p-6 space-y-3"
              >
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-brand-electric" />
                  Schedule Programme
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Programme Title"
                  value={newProgramme.title}
                  onChange={(e) => setNewProgramme({ ...newProgramme, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Broadcaster Name"
                  value={newProgramme.broadcasterName}
                  onChange={(e) =>
                    setNewProgramme({ ...newProgramme, broadcasterName: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <input
                  type="datetime-local"
                  required
                  value={newProgramme.startTime}
                  onChange={(e) =>
                    setNewProgramme({ ...newProgramme, startTime: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <input
                  type="number"
                  min={10}
                  value={newProgramme.durationMinutes}
                  onChange={(e) =>
                    setNewProgramme({ ...newProgramme, durationMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <input
                  type="text"
                  placeholder="Category"
                  value={newProgramme.category}
                  onChange={(e) => setNewProgramme({ ...newProgramme, category: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <textarea
                  placeholder="Description"
                  value={newProgramme.description}
                  onChange={(e) =>
                    setNewProgramme({ ...newProgramme, description: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-brand-purple hover:bg-brand-violet font-bold text-sm"
                >
                  Save Programme
                </button>
              </form>

              <div className="lg:col-span-2 glass-panel p-6 space-y-3">
                <h3 className="font-bold text-base">Scheduled Programmes</h3>
                {programmes.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl bg-navy-950/70 border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-sm">{p.title}</div>
                      <div className="text-xs text-slate-400">
                        {p.broadcasterName} • {new Date(p.startTime).toLocaleString()} (
                        {p.durationMinutes}m)
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        await api.deleteProgramme(p.id);
                        await loadAll();
                      }}
                      className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.createAnnouncement(newAnnouncement);
                  setNewAnnouncement({ title: '', message: '', priority: 'info' });
                  await loadAll();
                }}
                className="glass-panel p-6 space-y-3"
              >
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-brand-electric" />
                  Post Announcement
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Title"
                  value={newAnnouncement.title}
                  onChange={(e) =>
                    setNewAnnouncement({ ...newAnnouncement, title: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <textarea
                  required
                  placeholder="Announcement message"
                  value={newAnnouncement.message}
                  onChange={(e) =>
                    setNewAnnouncement({ ...newAnnouncement, message: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-brand-purple hover:bg-brand-violet font-bold text-sm"
                >
                  Publish Announcement
                </button>
              </form>

              <div className="lg:col-span-2 glass-panel p-6 space-y-3">
                <h3 className="font-bold text-base">Announcements</h3>
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="p-4 rounded-xl bg-navy-950/70 border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-sm">{a.title}</div>
                      <div className="text-xs text-slate-400">{a.message}</div>
                    </div>
                    <button
                      onClick={async () => {
                        await api.deleteAnnouncement(a.id);
                        await loadAll();
                      }}
                      className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'settings' && settings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.updateSettings(settings);
                await loadAll();
              }}
              className="glass-panel p-6 max-w-2xl space-y-4"
            >
              <h3 className="font-bold text-base flex items-center gap-2">
                <Settings className="w-4 h-4 text-brand-electric" />
                Station Settings
              </h3>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Station Name</label>
                <input
                  type="text"
                  value={settings.stationName}
                  onChange={(e) => setSettings({ ...settings, stationName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tagline</label>
                <input
                  type="text"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Default LiveKit Room</label>
                <input
                  type="text"
                  value={settings.livekitRoomName}
                  onChange={(e) => setSettings({ ...settings, livekitRoomName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={settings.chatEnabled}
                  onChange={(e) => setSettings({ ...settings, chatEnabled: e.target.checked })}
                />
                Enable Listener Chat
              </label>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-brand-purple hover:bg-brand-violet font-bold text-sm"
              >
                Save Station Settings
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
