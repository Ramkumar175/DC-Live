import React, { useEffect, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Audio } from 'expo-av';

const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080').replace(/\/$/, '');

export default function App() {
  const [broadcast, setBroadcast] = useState<{ title: string; host_name: string; hls_url?: string } | null>(null);
  const [listeners, setListeners] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState('Ready');
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<Array<{ id: string; senderName: string; message: string }>>([]);

  const soundRef = useRef<Audio.Sound | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    void Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
    });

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

    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'listener_count') setListeners(msg.count ?? 0);
      if (msg.type === 'broadcast_status') setBroadcast(msg.broadcast ?? null);
      if (msg.type === 'chat_message' && msg.message) {
        setMessages((prev) => [...prev.slice(-30), msg.message]);
      }
    };

    return () => {
      ws.close();
      void soundRef.current?.unloadAsync();
    };
  }, []);

  const togglePlay = async () => {
    if (playing && soundRef.current) {
      await soundRef.current.stopAsync();
      await soundRef.current.unloadAsync();
      soundRef.current = null;
      setPlaying(false);
      setStatus('Paused');
      return;
    }

    if (!broadcast?.hls_url) {
      setStatus('No live HLS stream active yet.');
      return;
    }

    setStatus('Connecting...');
    const { sound } = await Audio.Sound.createAsync({ uri: broadcast.hls_url }, { shouldPlay: true });
    soundRef.current = sound;
    setPlaying(true);
    setStatus('ON AIR • Live Audio');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>DCLive</Text>
        <Text style={styles.tagline}>We Care... We Share... &amp; We Are on Air!</Text>

        <View style={styles.card}>
          <Text style={styles.badge}>{broadcast ? '● ON AIR' : 'OFF AIR'} • {listeners} listening</Text>
          <Text style={styles.title}>{broadcast?.title || 'Station Standby'}</Text>
          <Text style={styles.sub}>{broadcast ? `Host: ${broadcast.host_name}` : status}</Text>

          <TouchableOpacity style={styles.playBtn} onPress={togglePlay}>
            <Text style={styles.playText}>{playing ? 'PAUSE RADIO' : 'PLAY LIVE RADIO'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Live Chat</Text>
          {messages.map((m) => (
            <Text key={m.id} style={styles.chatLine}>
              <Text style={styles.chatSender}>{m.senderName}: </Text>
              {m.message}
            </Text>
          ))}
          <View style={styles.chatRow}>
            <TextInput
              style={styles.input}
              placeholder="Send a message..."
              placeholderTextColor="#64748B"
              value={chatInput}
              onChangeText={setChatInput}
            />
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={() => {
                if (!chatInput.trim()) return;
                wsRef.current?.send(JSON.stringify({ type: 'chat', sender: 'Mobile Listener', text: chatInput }));
                setChatInput('');
              }}
            >
              <Text style={styles.sendText}>Send</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#060A18' },
  content: { padding: 20, gap: 16 },
  brand: { fontSize: 28, fontWeight: '900', color: '#FFFFFF' },
  tagline: { fontSize: 12, color: '#38BDF8', marginBottom: 8 },
  card: {
    backgroundColor: '#0B0F1E',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 10,
  },
  badge: { fontSize: 12, fontWeight: '800', color: '#22C55E' },
  title: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  sub: { fontSize: 13, color: '#94A3B8' },
  playBtn: {
    marginTop: 8,
    backgroundColor: '#7C3AED',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  playText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  chatLine: { color: '#E2E8F0', fontSize: 12 },
  chatSender: { color: '#38BDF8', fontWeight: '700' },
  chatRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  input: {
    flex: 1,
    backgroundColor: '#060A18',
    color: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  sendBtn: { backgroundColor: '#7C3AED', borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' },
  sendText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
});
