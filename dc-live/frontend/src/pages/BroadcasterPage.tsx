import React, { useEffect, useState } from 'react';
import {
  Radio,
  MonitorSpeaker,
  Mic,
  MicOff,
  Music,
  Volume2,
  Headphones,
  Play,
  Pause,
  Square,
  AlertTriangle,
  CheckCircle2,
  Users,
  Clock,
  ShieldCheck,
  ExternalLink,
  Video,
} from 'lucide-react';
import { AudioMeter } from '../components/AudioMeter';
import { useBroadcast } from '../context/BroadcastContext';
import { api } from '../services/api';
import { BroadcastRecord, ProgrammeRecord } from '../types';

interface BroadcasterPageProps {
  activeBroadcast: BroadcastRecord | null;
  liveListeners: number;
  onBroadcastChanged: (b: BroadcastRecord | null) => void;
}

export function BroadcasterPage({
  activeBroadcast,
  liveListeners,
  onBroadcastChanged,
}: BroadcasterPageProps) {
  const {
    programmeId,
    setProgrammeId,
    programmeName,
    setProgrammeName,
    consentConfirmed,
    setConsentConfirmed,
    tabConnected,
    tabLabel,
    micEnabled,
    bgmEnabled,
    monitoring,
    masterVolume,
    inputLevel,
    micLevel,
    outputLevel,
    activeSpeaker,
    streamStatus,
    elapsedSeconds,
    connectionQuality,
    error,
    connectGoogleMeet,
    toggleMic,
    toggleBgm,
    setBgmFile,
    toggleMonitoring,
    setMasterVolume,
    goLive,
    pauseResume,
    endBroadcast,
    isBroadcastingLocally,
  } = useBroadcast();

  const [meetUrl, setMeetUrl] = useState<string>(
    () => localStorage.getItem('dclive_meet_url') || ''
  );
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);

  useEffect(() => {
    void api
      .listProgrammes()
      .then((res) => setProgrammes(res.programmes))
      .catch(() => {});
  }, []);

  const handleMeetUrlChange = (val: string) => {
    setMeetUrl(val);
    localStorage.setItem('dclive_meet_url', val);
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
  };

  return (
    <div className="space-y-6">
      {/* Header + Compact Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Broadcaster Studio</h2>
          <p className="text-sm text-slate-400">
            Connect Google Meet audio and go live to DC Live listeners
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-navy-900 border border-white/10 text-xs flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-brand-electric" />
            <span className="font-mono font-bold">{formatTime(elapsedSeconds)}</span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-navy-900 border border-white/10 text-xs flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-brand-electric" />
            <span className="font-bold">{liveListeners}</span>
            <span className="text-slate-400">listeners</span>
          </div>
          <div
            className={`px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${
              streamStatus === 'live'
                ? 'bg-brand-live/15 border-brand-live/50 text-brand-live on-air-glow'
                : streamStatus === 'paused'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-navy-900 border-white/10 text-slate-300'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {streamStatus === 'live'
              ? `ON AIR • ${connectionQuality}`
              : streamStatus.toUpperCase()}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {activeBroadcast && !isBroadcastingLocally && (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-sm flex flex-wrap items-center justify-between gap-3">
          <span>
            Another broadcast (<strong>{activeBroadcast.programmeName}</strong>) is currently active.
          </span>
          <button
            type="button"
            onClick={async () => {
              await api.forceEndActiveBroadcast().catch(() => {});
              onBroadcastChanged(null);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold text-xs"
          >
            End Previous Session
          </button>
        </div>
      )}

      {/* Clean 3-Step Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Step 1: Google Meet Audio */}
        <section className="glass-panel p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <MonitorSpeaker className="w-5 h-5 text-brand-electric" />
                1. Google Meet Audio
              </h3>
              <span
                className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${
                  tabConnected
                    ? 'bg-brand-live/20 text-brand-live'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {tabConnected ? 'Connected' : 'Not Connected'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-navy-950/70 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-brand-electric" />
                  Google Meet Link
                </span>
                <a
                  href="https://meet.google.com/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-brand-electric hover:underline flex items-center gap-1"
                >
                  + Create Meet
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <input
                type="url"
                value={meetUrl}
                onChange={(e) => handleMeetUrlChange(e.target.value)}
                placeholder="Paste https://meet.google.com/xxx-yyyy-zzz"
                className="w-full px-3 py-2.5 rounded-lg bg-navy-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-purple"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const text = await navigator.clipboard.readText();
                      if (text.trim()) handleMeetUrlChange(text.trim());
                    } catch {
                      // ignore
                    }
                  }}
                  className="py-2 rounded-lg bg-navy-800 hover:bg-navy-700 border border-white/10 text-xs font-semibold text-slate-200"
                >
                  Paste Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetUrl = meetUrl.trim() || 'https://meet.google.com/new';
                    window.open(
                      targetUrl,
                      'dclive_google_meet',
                      'width=960,height=720,menubar=no,toolbar=no,location=yes'
                    );
                  }}
                  className="py-2 rounded-lg bg-brand-purple hover:bg-brand-violet text-white text-xs font-bold flex items-center justify-center gap-1"
                >
                  Open Meet
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            <button
              onClick={() => void connectGoogleMeet()}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-brand-blue to-brand-purple hover:opacity-95 font-bold text-sm transition shadow-lg"
            >
              {tabConnected ? 'Reconnect Google Meet Tab' : 'Connect Google Meet Audio'}
            </button>

            <p className="text-[11px] text-slate-400 text-center">
              Select <strong>Chrome Tab</strong> &rarr; your <strong>Google Meet</strong> tab
              &rarr; enable <strong>Share tab audio</strong>.
            </p>

            {tabLabel && (
              <div className="flex items-center gap-2 text-xs text-brand-live bg-brand-live/10 p-2.5 rounded-lg border border-brand-live/30">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{tabLabel}</span>
              </div>
            )}
          </div>

          <div className="space-y-3 pt-2 border-t border-white/10">
            <AudioMeter label="Google Meet Audio" level={inputLevel} />
            {micEnabled && <AudioMeter label="Host Microphone" level={micLevel} />}
            <AudioMeter label="Radio Output" level={outputLevel} />
          </div>
        </section>

        {/* Step 2: Audio Mixer */}
        <section className="glass-panel p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Volume2 className="w-5 h-5 text-brand-electric" />
              2. Audio Mixer
            </h3>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-navy-950/70 border border-white/10">
              <div className="flex items-center gap-2.5">
                {micEnabled ? (
                  <Mic className="w-4 h-4 text-brand-live" />
                ) : (
                  <MicOff className="w-4 h-4 text-slate-400" />
                )}
                <div>
                  <div className="text-sm font-semibold">Host Microphone</div>
                  <div className="text-[11px] text-slate-400">Include your voice with Meet</div>
                </div>
              </div>
              <button
                onClick={() => void toggleMic()}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  micEnabled
                    ? 'bg-brand-live text-navy-950'
                    : 'bg-navy-800 text-slate-300 border border-white/10'
                }`}
              >
                {micEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-navy-950/70 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Music className="w-4 h-4 text-brand-violet" />
                  <div>
                    <div className="text-sm font-semibold">Background Music</div>
                    <div className="text-[11px] text-slate-400">Optional soft music bed</div>
                  </div>
                </div>
                <button
                  onClick={toggleBgm}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    bgmEnabled
                      ? 'bg-brand-purple text-white'
                      : 'bg-navy-800 text-slate-300 border border-white/10'
                  }`}
                >
                  {bgmEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setBgmFile(e.target.files?.[0] || null)}
                className="block w-full text-[11px] text-slate-400 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-navy-800 file:text-slate-200 hover:file:bg-navy-700"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-navy-950/70 border border-white/10">
              <div className="flex items-center gap-2.5">
                <Headphones className="w-4 h-4 text-brand-electric" />
                <div>
                  <div className="text-sm font-semibold">Headphone Monitor</div>
                  <div className="text-[11px] text-slate-400">Listen locally (use headphones)</div>
                </div>
              </div>
              <button
                onClick={toggleMonitoring}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  monitoring
                    ? 'bg-brand-electric text-navy-950'
                    : 'bg-navy-800 text-slate-300 border border-white/10'
                }`}
              >
                {monitoring ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-medium">Master Volume</span>
              <span className="font-mono text-brand-electric">
                {Math.round(masterVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={masterVolume}
              onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
              className="studio-slider w-full"
            />
          </div>
        </section>

        {/* Step 3: Go Live */}
        <section className="glass-panel p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-brand-live" />
              3. Go Live
            </h3>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Select Programme</label>
              <select
                value={programmeId}
                disabled={isBroadcastingLocally}
                onChange={(e) => {
                  const id = e.target.value;
                  setProgrammeId(id);
                  const found = programmes.find((p) => p.id === id);
                  setProgrammeName(found ? found.title : 'DC Live Community Show');
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-xs text-white focus:outline-none focus:border-brand-purple disabled:opacity-60"
              >
                <option value="">DC Live Community Show (General)</option>
                {programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-xl bg-navy-950/70 border border-white/10 flex items-center justify-between text-xs">
              <span className="text-slate-400">Speaking Now</span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                  activeSpeaker === 'silent'
                    ? 'bg-white/10 text-slate-400'
                    : 'bg-brand-live/20 text-brand-live'
                }`}
              >
                {activeSpeaker === 'both'
                  ? 'Host & Guest'
                  : activeSpeaker === 'host'
                  ? 'Host'
                  : activeSpeaker === 'guest'
                  ? 'Google Meet'
                  : 'Silent'}
              </span>
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-navy-950/70 border border-white/10 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                disabled={isBroadcastingLocally}
                className="mt-0.5 rounded border-white/20 bg-navy-900 text-brand-live"
              />
              <span>
                I confirm Google Meet participants are informed this session is being broadcast live
                on DC Live.
              </span>
            </label>
          </div>

          <div className="space-y-3 pt-4">
            {!isBroadcastingLocally ? (
              <button
                onClick={() => void goLive(onBroadcastChanged, meetUrl)}
                disabled={streamStatus === 'connecting'}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-brand-live to-emerald-600 hover:opacity-95 text-navy-950 font-extrabold text-base tracking-wide shadow-xl transition disabled:opacity-50"
              >
                {streamStatus === 'connecting' ? 'STARTING BROADCAST...' : 'GO LIVE'}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => void pauseResume(onBroadcastChanged)}
                  className="py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold text-sm flex items-center justify-center gap-2 transition"
                >
                  {streamStatus === 'paused' ? (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      RESUME
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 fill-current" />
                      PAUSE
                    </>
                  )}
                </button>
                <button
                  onClick={() => void endBroadcast(onBroadcastChanged)}
                  className="py-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
                >
                  <Square className="w-4 h-4 fill-current" />
                  END BROADCAST
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
