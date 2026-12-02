import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BroadcastProvider, SignalHandler, useBroadcast } from './context/BroadcastContext';
import { Layout } from './components/Layout';
import { ListenerPage } from './pages/ListenerPage';
import { BroadcasterPage } from './pages/BroadcasterPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { ProgrammesPage } from './pages/ProgrammesPage';
import { LoginPage } from './pages/LoginPage';
import { api, createSignalingSocket } from './services/api';
import { BroadcastRecord, ChatMessage, InfraHealth, SpeakerActivity, TranscriptEntry } from './types';

function BroadcastSignalBridge({
  subscribeSignal,
}: {
  subscribeSignal: (handler: SignalHandler) => () => void;
}) {
  const { handleSignalMessage } = useBroadcast();
  useEffect(() => {
    return subscribeSignal((msg) => {
      void handleSignalMessage(msg);
    });
  }, [subscribeSignal, handleSignalMessage]);
  return null;
}

function AppRoutes() {
  const { profile } = useAuth();
  const { isBroadcastingLocally } = useBroadcast();
  const [activeBroadcast, setActiveBroadcast] = useState<BroadcastRecord | null>(null);
  const [liveListeners, setLiveListeners] = useState<number>(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [speakerActivity, setSpeakerActivity] = useState<SpeakerActivity | null>(null);
  const [health, setHealth] = useState<InfraHealth | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const signalListenersRef = useRef<Set<SignalHandler>>(new Set());
  const isBroadcastingRef = useRef(isBroadcastingLocally);

  useEffect(() => {
    isBroadcastingRef.current = isBroadcastingLocally;
    if (isBroadcastingLocally && wsRef.current?.readyState === WebSocket.OPEN && profile) {
      wsRef.current.send(
        JSON.stringify({
          type: 'identify',
          role: 'broadcaster',
          name: profile.displayName,
        })
      );
    }
  }, [isBroadcastingLocally, profile]);

  const subscribeSignal = useCallback((handler: SignalHandler) => {
    signalListenersRef.current.add(handler);
    return () => {
      signalListenersRef.current.delete(handler);
    };
  }, []);

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    void api
      .health()
      .then(setHealth)
      .catch(() => {});

    const syncBroadcast = () => {
      void api
        .getActiveBroadcast()
        .then((res) => {
          setActiveBroadcast(res.broadcast);
          setLiveListeners(res.liveListenerCount);
        })
        .catch(() => {});
    };

    syncBroadcast();
    const pollTimer = setInterval(syncBroadcast, 5000);
    return () => clearInterval(pollTimer);
  }, []);

  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connectWs = () => {
      if (closed) return;
      const ws = createSignalingSocket();
      wsRef.current = ws;

      ws.onopen = () => {
        if (profile) {
          ws.send(
            JSON.stringify({
              type: 'identify',
              role: isBroadcastingRef.current ? 'broadcaster' : profile.role,
              name: profile.displayName,
            })
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as Record<string, any>;
          if (data.type === 'init') {
            setLiveListeners(data.listenerCount ?? 0);
            if (data.activeBroadcast !== undefined) {
              setActiveBroadcast(data.activeBroadcast ?? null);
            }
            if (Array.isArray(data.recentChat)) {
              setChatMessages(data.recentChat);
            }
            if (Array.isArray(data.recentTranscripts)) {
              setTranscripts(data.recentTranscripts);
            }
          } else if (data.type === 'listener_count') {
            setLiveListeners(data.count ?? 0);
          } else if (data.type === 'broadcast_status') {
            setActiveBroadcast(data.broadcast ?? null);
          } else if (data.type === 'chat_message' && data.message) {
            setChatMessages((prev) => [...prev.slice(-49), data.message]);
          } else if (data.type === 'transcript_entry' && data.entry) {
            setTranscripts((prev) => [...prev.slice(-99), data.entry]);
          } else if (data.type === 'speaker_activity' && data.activity) {
            setSpeakerActivity(data.activity);
          }

          for (const handler of signalListenersRef.current) {
            handler(data);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = setTimeout(connectWs, 3000);
        }
      };
    };

    connectWs();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [profile?.uid, profile?.role]);

  const sendChat = (sender: string, text: string) => {
    sendSignal({ type: 'chat', sender, text });
  };

  return (
    <Layout activeBroadcast={activeBroadcast} liveListeners={liveListeners} health={health}>
      <BroadcastSignalBridge subscribeSignal={subscribeSignal} />
      <Routes>
        <Route
          path="/"
          element={
            <ListenerPage
              activeBroadcast={activeBroadcast}
              liveListeners={liveListeners}
              chatMessages={chatMessages}
              transcripts={transcripts}
              speakerActivity={speakerActivity}
              onSendChat={sendChat}
              sendSignal={sendSignal}
              subscribeSignal={subscribeSignal}
            />
          }
        />
        <Route path="/programmes" element={<ProgrammesPage />} />
        <Route
          path="/broadcaster"
          element={
            <BroadcasterPage
              activeBroadcast={activeBroadcast}
              liveListeners={liveListeners}
              onBroadcastChanged={setActiveBroadcast}
            />
          }
        />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </Layout>
  );
}

function AppShell() {
  const wsBridgeRef = useRef<((payload: Record<string, unknown>) => void) | null>(null);
  return (
    <BroadcastProvider
      sendSignal={(payload) => {
        wsBridgeRef.current?.(payload);
      }}
    >
      <AppRoutesWithWsBridge onRegisterSender={(fn) => (wsBridgeRef.current = fn)} />
    </BroadcastProvider>
  );
}

function AppRoutesWithWsBridge({
  onRegisterSender,
}: {
  onRegisterSender: (fn: (payload: Record<string, unknown>) => void) => void;
}) {
  const { profile } = useAuth();
  const { isBroadcastingLocally, handleSignalMessage } = useBroadcast();
  const [activeBroadcast, setActiveBroadcast] = useState<BroadcastRecord | null>(null);
  const [liveListeners, setLiveListeners] = useState<number>(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [speakerActivity, setSpeakerActivity] = useState<SpeakerActivity | null>(null);
  const [health, setHealth] = useState<InfraHealth | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const signalListenersRef = useRef<Set<SignalHandler>>(new Set());
  const isBroadcastingRef = useRef(isBroadcastingLocally);

  useEffect(() => {
    isBroadcastingRef.current = isBroadcastingLocally;
    if (isBroadcastingLocally && wsRef.current?.readyState === WebSocket.OPEN && profile) {
      wsRef.current.send(
        JSON.stringify({
          type: 'identify',
          role: 'broadcaster',
          name: profile.displayName,
        })
      );
    }
  }, [isBroadcastingLocally, profile]);

  const subscribeSignal = useCallback((handler: SignalHandler) => {
    signalListenersRef.current.add(handler);
    return () => {
      signalListenersRef.current.delete(handler);
    };
  }, []);

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    onRegisterSender(sendSignal);
  }, [onRegisterSender, sendSignal]);

  useEffect(() => {
    return subscribeSignal((msg) => {
      void handleSignalMessage(msg);
    });
  }, [subscribeSignal, handleSignalMessage]);

  useEffect(() => {
    void api
      .health()
      .then(setHealth)
      .catch(() => {});

    const syncBroadcast = () => {
      void api
        .getActiveBroadcast()
        .then((res) => {
          setActiveBroadcast(res.broadcast);
          setLiveListeners(res.liveListenerCount);
        })
        .catch(() => {});
    };

    syncBroadcast();
    const pollTimer = setInterval(syncBroadcast, 5000);
    return () => clearInterval(pollTimer);
  }, []);

  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connectWs = () => {
      if (closed) return;
      const ws = createSignalingSocket();
      wsRef.current = ws;

      ws.onopen = () => {
        if (profile) {
          ws.send(
            JSON.stringify({
              type: 'identify',
              role: isBroadcastingRef.current ? 'broadcaster' : profile.role,
              name: profile.displayName,
            })
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as Record<string, any>;
          if (data.type === 'init') {
            setLiveListeners(data.listenerCount ?? 0);
            if (data.activeBroadcast !== undefined) {
              setActiveBroadcast(data.activeBroadcast ?? null);
            }
            if (Array.isArray(data.recentChat)) {
              setChatMessages(data.recentChat);
            }
            if (Array.isArray(data.recentTranscripts)) {
              setTranscripts(data.recentTranscripts);
            }
          } else if (data.type === 'listener_count') {
            setLiveListeners(data.count ?? 0);
          } else if (data.type === 'broadcast_status') {
            setActiveBroadcast(data.broadcast ?? null);
          } else if (data.type === 'chat_message' && data.message) {
            setChatMessages((prev) => [...prev.slice(-49), data.message]);
          } else if (data.type === 'transcript_entry' && data.entry) {
            setTranscripts((prev) => [...prev.slice(-99), data.entry]);
          } else if (data.type === 'speaker_activity' && data.activity) {
            setSpeakerActivity(data.activity);
          }

          for (const handler of signalListenersRef.current) {
            handler(data);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = setTimeout(connectWs, 3000);
        }
      };
    };

    connectWs();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [profile?.uid, profile?.role]);

  const sendChat = (sender: string, text: string) => {
    sendSignal({ type: 'chat', sender, text });
  };

  return (
    <Layout activeBroadcast={activeBroadcast} liveListeners={liveListeners} health={health}>
      <Routes>
        <Route
          path="/"
          element={
            <ListenerPage
              activeBroadcast={activeBroadcast}
              liveListeners={liveListeners}
              chatMessages={chatMessages}
              transcripts={transcripts}
              speakerActivity={speakerActivity}
              onSendChat={sendChat}
              sendSignal={sendSignal}
              subscribeSignal={subscribeSignal}
            />
          }
        />
        <Route path="/programmes" element={<ProgrammesPage />} />
        <Route
          path="/broadcaster"
          element={
            <BroadcasterPage
              activeBroadcast={activeBroadcast}
              liveListeners={liveListeners}
              onBroadcastChanged={setActiveBroadcast}
            />
          }
        />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
