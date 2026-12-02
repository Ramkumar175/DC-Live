import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Radio,
  Users,
  Share2,
  Send,
  AlertCircle,
  Check,
  Calendar,
  Megaphone,
  Wifi,
  ExternalLink,
  MessageSquareText,
} from 'lucide-react';
import { api } from '../services/api';
import {
  AnnouncementRecord,
  BroadcastRecord,
  ChatMessage,
  ProgrammeRecord,
  SpeakerActivity,
  TranscriptEntry,
} from '../types';
import { SignalHandler } from '../context/BroadcastContext';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface ListenerPageProps {
  activeBroadcast: BroadcastRecord | null;
  liveListeners: number;
  chatMessages: ChatMessage[];
  transcripts: TranscriptEntry[];
  speakerActivity: SpeakerActivity | null;
  onSendChat: (sender: string, text: string) => void;
  sendSignal: (payload: Record<string, unknown>) => void;
  subscribeSignal: (handler: SignalHandler) => () => void;
}

export function ListenerPage({
  activeBroadcast,
  liveListeners,
  chatMessages,
  transcripts,
  speakerActivity,
  onSendChat,
  sendSignal,
  subscribeSignal,
}: ListenerPageProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<string>('Ready to tune in');
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolume] = useState<number>(0.85);
  const [muted, setMuted] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);

  const [chatSender, setChatSender] = useState<string>('Listener');
  const [chatInput, setChatInput] = useState<string>('');
  const [geoConsent, setGeoConsent] = useState<boolean>(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const [hasVideo, setHasVideo] = useState<boolean>(false);

  useEffect(() => {
    if (hasVideo && videoElRef.current && remoteStreamRef.current) {
      videoElRef.current.srcObject = remoteStreamRef.current;
      videoElRef.current.play().catch(() => {});
    }
  }, [hasVideo]);
  const listenerIdRef = useRef<string>(`listener-${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    void api
      .listProgrammes()
      .then((res) => setProgrammes(res.programmes))
      .catch(() => {});
    void api
      .listAnnouncements(true)
      .then((res) => setAnnouncements(res.announcements))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = muted ? 0 : volume;
      audioElRef.current.muted = muted;
    }
  }, [volume, muted]);

  // Native WebRTC signaling handler for listener
  useEffect(() => {
    return subscribeSignal(async (msg) => {
      if (msg.type === 'webrtc_offer' && msg.sdp && pcRef.current) {
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          for (const cand of pendingIceRef.current) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current = [];
          const answer = await pcRef.current.createAnswer();
          await pcRef.current.setLocalDescription(answer);
          sendSignal({
            type: 'webrtc_answer',
            sdp: answer,
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to negotiate WebRTC audio');
          setIsConnecting(false);
        }
      } else if (msg.type === 'webrtc_ice' && msg.candidate && pcRef.current) {
        if (pcRef.current.remoteDescription) {
          await pcRef.current
            .addIceCandidate(new RTCIceCandidate(msg.candidate))
            .catch(() => {});
        } else {
          pendingIceRef.current.push(msg.candidate);
        }
      } else if (msg.type === 'webrtc_error') {
        setIsConnecting(false);
        setIsPlaying(false);
        setError(String(msg.error || 'Broadcaster stream is not available yet.'));
        setConnectionStatus('Stream unavailable');
      }
    });
  }, [subscribeSignal, sendSignal]);

  // Listener heartbeat & attendance duration tracking while playing
  useEffect(() => {
    if (!isPlaying) return;
    sendSignal({
      type: 'identify',
      role: 'listener',
      name: chatSender || 'Listener',
      listening: true,
    });
    const joinedAtMs = Date.now();
    const sendBeat = () => {
      void api
        .listenerHeartbeat({
          listenerId: listenerIdRef.current,
          displayName: chatSender || 'Listener',
          geoConsent,
        })
        .catch(() => {});
    };
    sendBeat();
    const timer = setInterval(sendBeat, 30000);
    return () => {
      clearInterval(timer);
      sendSignal({
        type: 'identify',
        role: 'listener',
        name: chatSender || 'Listener',
        listening: false,
      });
      const durationSeconds = Math.round((Date.now() - joinedAtMs) / 1000);
      void api.listenerLeave(listenerIdRef.current, durationSeconds).catch(() => {});
    };
  }, [isPlaying, geoConsent, chatSender, sendSignal]);

  useEffect(() => {
    return () => {
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!activeBroadcast && isPlaying) {
      disconnectStream('Broadcast has ended.');
    }
  }, [activeBroadcast]);

  const disconnectStream = (statusMsg = 'Disconnected') => {
    sendSignal({ type: 'webrtc_leave' });
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.srcObject = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    setHasVideo(false);
    setIsPlaying(false);
    setIsConnecting(false);
    setConnectionStatus(statusMsg);
  };

  const connectAndPlay = () => {
    setError(null);
    if (!activeBroadcast) {
      setError('No live broadcast is currently on air. Check upcoming programmes below.');
      return;
    }

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    setIsConnecting(true);
    setConnectionStatus('Connecting to Google Meet audio stream...');
    pendingIceRef.current = [];

    // Unlock Web Audio inside user click gesture
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const unlockCtx = new AudioCtx();
        void unlockCtx.resume().then(() => unlockCtx.close());
      }
    } catch {
      // ignore
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      remoteStreamRef.current = stream;
      if ((event.track.kind === 'audio' || stream.getAudioTracks().length > 0) && audioElRef.current) {
        const audioEl = audioElRef.current;
        audioEl.srcObject = stream;
        audioEl.muted = muted;
        audioEl.volume = muted ? 0 : volume;
        audioEl
          .play()
          .then(() => {
            setIsPlaying(true);
            setIsConnecting(false);
            setConnectionStatus('Connected • Live Google Meet Radio Audio');
          })
          .catch(() => {
            setIsPlaying(true);
            setIsConnecting(false);
            setError('Browser paused autoplay. Click Unmute / Play again to hear audio.');
          });
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({
          type: 'webrtc_ice',
          candidate: event.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setIsConnecting(false);
        setConnectionStatus('Connected • Live Google Meet Radio Audio');
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        setIsPlaying(false);
        setIsConnecting(false);
        setConnectionStatus(`Stream ${pc.connectionState}`);
      }
    };

    sendSignal({ type: 'webrtc_join' });
  };

  const handleTogglePlay = () => {
    if (isPlaying || isConnecting) {
      disconnectStream('Paused');
    } else {
      connectAndPlay();
    }
  };

  const handleShare = async () => {
    const shareUrl = 'https://dclive.in';
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatSender || 'Listener', chatInput);
    setChatInput('');
  };

  const isOnAir = activeBroadcast?.status === 'live';
  const upcomingProgrammes = programmes.filter((p) => p.status === 'upcoming').slice(0, 4);

  return (
    <div className="space-y-6">
      <audio ref={audioElRef} autoPlay playsInline className="sr-only" />

      {announcements.length > 0 && (
        <div className="glass-panel p-4 border-brand-purple/40 bg-gradient-to-r from-brand-purple/15 to-brand-blue/10 flex items-start gap-3">
          <Megaphone className="w-5 h-5 text-brand-electric flex-shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <div className="font-semibold text-white">{announcements[0].title}</div>
            <p className="text-slate-300 text-xs">{announcements[0].message}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 glass-panel p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-brand-purple/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-brand-blue/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase border ${
                    isOnAir
                      ? 'bg-brand-live/15 border-brand-live/50 text-brand-live on-air-glow'
                      : 'bg-slate-800/80 border-white/10 text-slate-400'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isOnAir ? 'bg-brand-live animate-ping' : 'bg-slate-500'
                    }`}
                  />
                  {isOnAir
                    ? 'ON AIR'
                    : activeBroadcast?.status === 'paused'
                    ? 'BROADCAST PAUSED'
                    : 'OFF AIR'}
                </span>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-800/90 border border-white/10 text-xs text-slate-300">
                  <Users className="w-3.5 h-3.5 text-brand-electric" />
                  {liveListeners} Live Listeners
                </span>
              </div>

              <div className="flex items-center gap-2">
                {activeBroadcast?.meetUrl && (
                  <a
                    href={activeBroadcast.meetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-blue hover:bg-blue-500 text-white text-xs font-bold transition"
                  >
                    Join Google Meet
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  onClick={() => void handleShare()}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-brand-live" />
                      Copied dclive.in
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5 text-brand-electric" />
                      Share Radio Link
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6 py-4">
              <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-gradient-to-br from-brand-purple via-brand-blue to-brand-electric p-[2px] shadow-2xl flex-shrink-0">
                <div className="w-full h-full rounded-[22px] bg-navy-950 flex flex-col items-center justify-center p-3 text-center">
                  <Radio
                    className={`w-12 h-12 mb-1.5 ${
                      isOnAir ? 'text-brand-live animate-pulse' : 'text-brand-electric'
                    }`}
                  />
                  <span className="text-xs font-bold tracking-widest text-slate-300">
                    DC LIVE
                  </span>
                </div>
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2">
                <div className="text-xs uppercase tracking-widest text-brand-electric font-semibold">
                  {activeBroadcast ? 'Now Playing Live' : 'DesiCrew Online Radio'}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {activeBroadcast?.programmeName || 'Station Standby'}
                </h2>
                <p className="text-sm text-slate-300">
                  {activeBroadcast
                    ? `Hosted by ${activeBroadcast.hostName} • ${activeBroadcast.category || 'Live Talk'}`
                    : 'No live broadcast right now. Tune in when our next DesiCrew show goes on air!'}
                </p>
                <div className="flex items-center justify-center sm:justify-start gap-2 text-xs text-slate-400 pt-1">
                  <Wifi className="w-3.5 h-3.5 text-brand-electric" />
                  <span>{connectionStatus}</span>
                </div>
                {activeBroadcast && speakerActivity && speakerActivity.activeSpeaker !== 'silent' && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-live/15 border border-brand-live/40 text-brand-live text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-brand-live animate-pulse" />
                    Speaking:{' '}
                    {speakerActivity.activeSpeaker === 'both'
                      ? `${speakerActivity.hostName} & ${speakerActivity.guestName}`
                      : speakerActivity.activeSpeaker === 'host'
                      ? speakerActivity.hostName
                      : speakerActivity.guestName}
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="p-4 sm:p-5 rounded-2xl bg-navy-950/80 border border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label className="text-xs text-slate-300 font-medium whitespace-nowrap">
                  Your Name:
                </label>
                <input
                  type="text"
                  value={chatSender}
                  onChange={(e) => setChatSender(e.target.value)}
                  placeholder="Enter your name to listen"
                  className="flex-1 px-3 py-2 rounded-xl bg-navy-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-purple"
                />
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
                <button
                  onClick={handleTogglePlay}
                disabled={isConnecting}
                className={`w-full sm:w-auto flex items-center justify-center gap-3 px-7 py-4 rounded-2xl font-bold text-sm tracking-wide transition shadow-xl ${
                  isPlaying
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-gradient-to-r from-brand-purple to-brand-blue hover:opacity-95 text-white purple-glow'
                } disabled:opacity-50`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-5 h-5 fill-current" />
                    PAUSE RADIO
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 fill-current" />
                    {isConnecting ? 'CONNECTING...' : 'PLAY LIVE RADIO'}
                  </>
                )}
              </button>

              <div className="flex items-center gap-3 w-full sm:w-64">
                <button
                  onClick={() => setMuted(!muted)}
                  className="p-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-white/10 text-slate-200 transition"
                  aria-label={muted ? 'Unmute' : 'Mute'}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-brand-electric" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(parseFloat(e.target.value));
                  }}
                  className="studio-slider flex-1"
                  aria-label="Volume"
                />
                <span className="text-xs font-mono text-slate-400 w-9 text-right">
                  {Math.round((muted ? 0 : volume) * 100)}%
                </span>
              </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={geoConsent}
                onChange={(e) => setGeoConsent(e.target.checked)}
                className="rounded border-white/20 bg-navy-900 text-brand-purple"
              />
              Allow anonymous listener statistics to help DC Live improve broadcast reach.
            </label>
          </div>
        </section>

        {/* Live Listener Chat */}
        <section className="glass-panel p-5 flex flex-col h-[460px]">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h3 className="font-bold text-sm tracking-wide">Live Listener Chat</h3>
            <span className="text-[11px] text-brand-electric">{chatMessages.length} messages</span>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
            {chatMessages.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-12">
                No messages yet. Say hello to the DesiCrew community!
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-2.5 rounded-xl bg-navy-950/70 border border-white/5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-brand-electric">{msg.sender}</span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-200 break-words">{msg.text}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleChatSubmit} className="pt-3 border-t border-white/10 space-y-2">
            <input
              type="text"
              value={chatSender}
              onChange={(e) => setChatSender(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-1.5 rounded-lg bg-navy-950 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-purple"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Send a message..."
                className="flex-1 px-3 py-2 rounded-xl bg-navy-950 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-purple"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-brand-purple hover:bg-brand-violet text-white transition"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Live Speech-to-Text Transcript */}
      {transcripts.length > 0 && (
        <section className="glass-panel p-6 space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-brand-live" />
            <h3 className="font-bold text-base">Live Speech Transcript</h3>
          </div>
          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
            {transcripts.map((t) => (
              <div
                key={t.id}
                className="p-2.5 rounded-xl bg-navy-950/70 border border-white/10 text-xs flex items-start justify-between gap-3"
              >
                <div>
                  <span className="font-semibold text-brand-electric">{t.speaker}: </span>
                  <span className="text-slate-200">{t.text}</span>
                </div>
                <span className="text-[10px] text-slate-500 whitespace-nowrap">
                  {new Date(t.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Programmes */}
      <section className="glass-panel p-6">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="w-5 h-5 text-brand-electric" />
          <h3 className="font-bold text-base">Upcoming Programmes</h3>
        </div>
        {upcomingProgrammes.length === 0 ? (
          <p className="text-xs text-slate-400">
            No upcoming programmes scheduled yet. Broadcasters and admins can schedule shows from
            the Admin Dashboard.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {upcomingProgrammes.map((prog) => (
              <div
                key={prog.id}
                className="p-4 rounded-xl bg-navy-950/70 border border-white/10 space-y-2"
              >
                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-brand-purple/20 text-brand-violet font-semibold">
                  {prog.category}
                </span>
                <h4 className="font-bold text-sm text-white">{prog.title}</h4>
                <p className="text-xs text-slate-400 line-clamp-2">{prog.description}</p>
                <div className="text-[11px] text-slate-300 pt-1">
                  Host: <span className="text-brand-electric">{prog.broadcasterName}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {new Date(prog.startTime).toLocaleString()} ({prog.durationMinutes}m)
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
