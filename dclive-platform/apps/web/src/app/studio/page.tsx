'use client';

import React, { useRef, useState } from 'react';
import { Mic, Radio, Square, MonitorSpeaker } from 'lucide-react';
import { API_URL, supabase } from '@/lib/supabase';

export default function StudioPage() {
  const [title, setTitle] = useState('DCLive Community Show');
  const [consent, setConsent] = useState(false);
  const [live, setLive] = useState(false);
  const [status, setStatus] = useState('Standby');
  const [error, setError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const broadcastIdRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  const captureMeetTab = async () => {
    setError(null);
    try {
      const tabStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      for (const v of tabStream.getVideoTracks()) {
        v.stop();
        tabStream.removeTrack(v);
      }
      if (tabStream.getAudioTracks().length === 0) {
        throw new Error('Enable "Share tab audio" when selecting your Google Meet tab.');
      }
      streamRef.current = tabStream;
      setStatus('Google Meet tab audio connected');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to capture Google Meet tab');
    }
  };

  const goLive = async () => {
    setError(null);
    if (!consent) {
      setError('Confirm participant consent before going live.');
      return;
    }
    if (!streamRef.current) {
      setError('Connect Google Meet tab audio first.');
      return;
    }
    const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null;
    if (!token) {
      setError('Sign in via Supabase Auth to start broadcasting.');
      return;
    }

    const res = await fetch(`${API_URL}/api/broadcasts/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title, mode: 'google_meet', consentConfirmed: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to start broadcast');
      return;
    }

    broadcastIdRef.current = data.broadcast.id;
    const wsUrl = API_URL.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:') + '/ws';
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'identify', role: 'broadcaster', name: 'DCLive Host' }));
    };

    ws.onmessage = async (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'webrtc_listener_joined' && streamRef.current) {
        const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
        peersRef.current.set(msg.listenerId, pc);
        streamRef.current.getTracks().forEach((t) => pc.addTrack(t, streamRef.current!));
        pc.onicecandidate = (e) => {
          if (e.candidate) {
            ws.send(JSON.stringify({ type: 'webrtc_ice', listenerId: msg.listenerId, candidate: e.candidate }));
          }
        };
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        ws.send(JSON.stringify({ type: 'webrtc_offer', listenerId: msg.listenerId, sdp: offer }));
      } else if (msg.type === 'webrtc_answer') {
        const pc = peersRef.current.get(msg.listenerId);
        if (pc) await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      } else if (msg.type === 'webrtc_ice' && msg.listenerId) {
        const pc = peersRef.current.get(msg.listenerId);
        if (pc && msg.candidate) await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
      }
    };

    setLive(true);
    setStatus('ON AIR');
  };

  const stopBroadcast = async () => {
    peersRef.current.forEach((pc) => pc.close());
    peersRef.current.clear();
    wsRef.current?.close();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (broadcastIdRef.current) {
      await fetch(`${API_URL}/api/broadcasts/${broadcastIdRef.current}/stop`, { method: 'POST' }).catch(() => {});
      broadcastIdRef.current = null;
    }
    setLive(false);
    setStatus('Standby');
  };

  return (
    <div className="max-w-2xl mx-auto rounded-2xl bg-[#0B0F1E] border border-white/10 p-8 space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold flex items-center gap-2">
          <Mic className="w-5 h-5 text-sky-400" />
          DCLive Broadcaster Studio
        </h1>
        <span className="text-xs font-bold uppercase text-emerald-400">{status}</span>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Show Title"
        className="w-full px-4 py-2.5 rounded-xl bg-[#060A18] border border-white/10 text-sm"
      />

      <button
        onClick={captureMeetTab}
        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm flex items-center justify-center gap-2"
      >
        <MonitorSpeaker className="w-4 h-4" />
        Connect Authorised Google Meet Tab Audio
      </button>

      <label className="flex items-center gap-2 text-xs text-slate-300">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        I confirm participants have consented to live broadcasting on DCLive.
      </label>

      {!live ? (
        <button
          onClick={goLive}
          className="w-full py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2"
        >
          <Radio className="w-4 h-4" />
          GO LIVE
        </button>
      ) : (
        <button
          onClick={stopBroadcast}
          className="w-full py-3.5 rounded-xl bg-red-600 text-white font-extrabold text-sm flex items-center justify-center gap-2"
        >
          <Square className="w-4 h-4" />
          STOP BROADCAST
        </button>
      )}
    </div>
  );
}
