'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Radio, Users, Send, Volume2, VolumeX } from 'lucide-react';
import { API_URL } from '@/lib/supabase';

interface Broadcast {
  id: string;
  title: string;
  host_name: string;
  mode: string;
  status: string;
}

interface ChatMsg {
  id: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export default function HomePage() {
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [listeners, setListeners] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [status, setStatus] = useState('Ready to tune in');
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/broadcasts/active`)
      .then((r) => r.json())
      .then((d) => {
        setBroadcast(d.broadcast || null);
        setListeners(d.liveListeners || 0);
      })
      .catch(() => {});

    const wsUrl = API_URL.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:') + '/ws';
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = async (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'init') {
        setListeners(msg.listenerCount ?? 0);
        if (msg.activeBroadcast !== undefined) setBroadcast(msg.activeBroadcast);
      } else if (msg.type === 'listener_count') {
        setListeners(msg.count ?? 0);
      } else if (msg.type === 'broadcast_status') {
        setBroadcast(msg.broadcast ?? null);
      } else if (msg.type === 'chat_message' && msg.message) {
        setChat((prev) => [...prev.slice(-49), msg.message]);
      } else if (msg.type === 'webrtc_offer' && pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        ws.send(JSON.stringify({ type: 'webrtc_answer', sdp: answer }));
      } else if (msg.type === 'webrtc_ice' && msg.candidate && pcRef.current) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
      }
    };

    return () => {
      ws.close();
      pcRef.current?.close();
    };
  }, []);

  const togglePlay = () => {
    if (playing) {
      pcRef.current?.close();
      pcRef.current = null;
      if (audioRef.current) audioRef.current.srcObject = null;
      setPlaying(false);
      setStatus('Paused');
      return;
    }

    if (!broadcast) {
      setStatus('No live broadcast is currently on air.');
      return;
    }

    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pcRef.current = pc;

    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      if (audioRef.current) {
        audioRef.current.srcObject = stream;
        audioRef.current.volume = muted ? 0 : volume;
        audioRef.current.play().then(() => {
          setPlaying(true);
          setStatus('Connected • Live WebRTC Audio');
        }).catch(() => {
          setStatus('Click Play again to allow audio playback.');
        });
      }
    };

    pc.onicecandidate = (e) => {
      if (e.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'webrtc_ice', candidate: e.candidate }));
      }
    };

    wsRef.current?.send(JSON.stringify({ type: 'webrtc_join' }));
    setStatus('Connecting...');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <audio ref={audioRef} autoPlay playsInline className="sr-only" />
      <section className="lg:col-span-2 rounded-2xl bg-[#0B0F1E] border border-white/10 p-8 space-y-6">
        <div className="flex items-center justify-between">
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${
              broadcast
                ? 'bg-red-500/15 border-red-500/40 text-red-400'
                : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            {broadcast ? '● ON AIR' : 'OFF AIR'}
          </span>
          <span className="text-xs text-sky-400 flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            {listeners} live listeners
          </span>
        </div>

        <div className="flex items-center gap-5">
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center">
            <Radio className="w-10 h-10 text-white" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-sky-400 font-semibold">
              DCLive Online Radio
            </div>
            <h1 className="text-2xl font-extrabold mt-1">
              {broadcast ? broadcast.title : 'Station Standby'}
            </h1>
            <p className="text-sm text-slate-400">
              {broadcast ? `Host: ${broadcast.host_name}` : status}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#060A18] border border-white/10">
          <button
            onClick={togglePlay}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 font-bold text-sm flex items-center gap-2"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {playing ? 'PAUSE RADIO' : 'PLAY LIVE RADIO'}
          </button>

          <div className="flex items-center gap-3 w-56">
            <button onClick={() => setMuted(!muted)}>
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setMuted(false);
                setVolume(v);
                if (audioRef.current) audioRef.current.volume = v;
              }}
              className="flex-1"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-[#0B0F1E] border border-white/10 p-5 flex flex-col h-[420px]">
        <h2 className="font-bold text-sm pb-3 border-b border-white/10">Live Chat</h2>
        <div className="flex-1 overflow-y-auto py-3 space-y-2 text-xs">
          {chat.map((c) => (
            <div key={c.id} className="p-2 rounded-lg bg-[#060A18] border border-white/5">
              <span className="font-bold text-sky-400">{c.senderName}: </span>
              <span>{c.message}</span>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!chatInput.trim()) return;
            wsRef.current?.send(JSON.stringify({ type: 'chat', sender: 'Listener', text: chatInput }));
            setChatInput('');
          }}
          className="flex gap-2 pt-2 border-t border-white/10"
        >
          <input
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Say hello..."
            className="flex-1 px-3 py-2 rounded-lg bg-[#060A18] border border-white/10 text-xs"
          />
          <button type="submit" className="px-3 py-2 rounded-lg bg-violet-600">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
