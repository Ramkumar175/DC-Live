import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { BroadcasterAudioEngine } from '../audio/BroadcasterAudioEngine';
import { useAuth } from './AuthContext';
import { api } from '../services/api';
import { BroadcastRecord } from '../types';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export type SignalHandler = (msg: Record<string, any>) => void;
export type BroadcastMode = 'google-meet-audio' | 'host-guest-conversation';

interface BroadcastContextValue {
  broadcastMode: BroadcastMode;
  setBroadcastMode: (mode: BroadcastMode) => Promise<void>;
  programmeId: string;
  setProgrammeId: (v: string) => void;
  programmeName: string;
  setProgrammeName: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  consentConfirmed: boolean;
  setConsentConfirmed: (v: boolean) => void;

  tabConnected: boolean;
  tabLabel: string | null;
  permissionStatus: 'idle' | 'granted' | 'denied' | 'disconnected';
  micEnabled: boolean;
  bgmEnabled: boolean;
  bgmFile: File | null;
  monitoring: boolean;
  masterVolume: number;
  videoTrack: MediaStreamTrack | null;
  recordingEnabled: boolean;
  setRecordingEnabled: (v: boolean) => void;
  recordedUrl: string | null;
  transcriptionEnabled: boolean;
  toggleTranscription: () => void;

  inputLevel: number;
  micLevel: number;
  outputLevel: number;
  guestName: string;
  setGuestName: (name: string) => void;
  activeSpeaker: 'host' | 'guest' | 'both' | 'silent';
  hostSpeakingSeconds: number;
  guestSpeakingSeconds: number;

  streamStatus: 'standby' | 'connecting' | 'live' | 'paused' | 'error';
  elapsedSeconds: number;
  connectionQuality: string;
  bitrateKbps: number;
  latencyMs: number;
  error: string | null;

  connectGoogleMeet: () => Promise<void>;
  toggleMic: () => Promise<void>;
  toggleBgm: () => void;
  setBgmFile: (file: File | null) => void;
  toggleMonitoring: () => void;
  setMasterVolume: (vol: number) => void;
  goLive: (onBroadcastChanged: (b: BroadcastRecord | null) => void, meetUrl?: string) => Promise<void>;
  pauseResume: (onBroadcastChanged: (b: BroadcastRecord | null) => void) => Promise<void>;
  endBroadcast: (onBroadcastChanged: (b: BroadcastRecord | null) => void) => Promise<void>;
  handleSignalMessage: (msg: Record<string, any>) => Promise<void>;
  isBroadcastingLocally: boolean;
}

const BroadcastContext = createContext<BroadcastContextValue | null>(null);

export function BroadcastProvider({
  children,
  sendSignal,
}: {
  children: React.ReactNode;
  sendSignal: (payload: Record<string, unknown>) => void;
}) {
  const { profile } = useAuth();

  const [broadcastMode, setBroadcastModeState] = useState<BroadcastMode>('host-guest-conversation');
  const [programmeId, setProgrammeId] = useState('');
  const [programmeName, setProgrammeName] = useState('DC Live Community Show');
  const [category, setCategory] = useState('Host + Guest Live');
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [tabConnected, setTabConnected] = useState(false);
  const [tabLabel, setTabLabel] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<
    'idle' | 'granted' | 'denied' | 'disconnected'
  >('idle');

  const [micEnabled, setMicEnabled] = useState(false);
  const [bgmEnabled, setBgmEnabled] = useState(false);
  const [bgmFile, setBgmFileState] = useState<File | null>(null);
  const [monitoring, setMonitoring] = useState(false);
  const [masterVolume, setMasterVolumeState] = useState(1.0);
  const [videoTrack, setVideoTrack] = useState<MediaStreamTrack | null>(null);
  const [recordingEnabled, setRecordingEnabled] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [transcriptionEnabled, setTranscriptionEnabled] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<any>(null);

  const [inputLevel, setInputLevel] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [guestName, setGuestName] = useState<string>(
    () => localStorage.getItem('dclive_guest_name') || 'Google Meet Guest'
  );
  const [activeSpeaker, setActiveSpeaker] = useState<'host' | 'guest' | 'both' | 'silent'>('silent');
  const [hostSpeakingSeconds, setHostSpeakingSeconds] = useState(0);
  const [guestSpeakingSeconds, setGuestSpeakingSeconds] = useState(0);

  const [streamStatus, setStreamStatus] = useState<
    'standby' | 'connecting' | 'live' | 'paused' | 'error'
  >('standby');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [connectionQuality, setConnectionQuality] = useState('N/A');
  const [bitrateKbps, setBitrateKbps] = useState(0);
  const [latencyMs, setLatencyMs] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const engineRef = useRef<BroadcasterAudioEngine | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const outputStreamRef = useRef<MediaStream | null>(null);
  const broadcastIdRef = useRef<string | null>(null);

  const levelsRef = useRef({ inputLevel: 0, micLevel: 0 });
  const speakingTotalsRef = useRef({ host: 0, guest: 0 });

  useEffect(() => {
    localStorage.setItem('dclive_guest_name', guestName);
  }, [guestName]);

  useEffect(() => {
    engineRef.current = new BroadcasterAudioEngine();
    const meterInterval = setInterval(() => {
      if (engineRef.current) {
        const levels = engineRef.current.getMeterLevels();
        setInputLevel(levels.inputLevel);
        setMicLevel(levels.micLevel);
        setOutputLevel(levels.outputLevel);
        levelsRef.current = { inputLevel: levels.inputLevel, micLevel: levels.micLevel };

        const hostTalking = levels.micLevel > 8;
        const guestTalking = levels.inputLevel > 8;
        setActiveSpeaker(
          hostTalking && guestTalking
            ? 'both'
            : hostTalking
            ? 'host'
            : guestTalking
            ? 'guest'
            : 'silent'
        );
      }
    }, 80);

    return () => {
      clearInterval(meterInterval);
      for (const pc of peersRef.current.values()) {
        pc.close();
      }
      peersRef.current.clear();
      engineRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (streamStatus !== 'live') return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (levelsRef.current.micLevel > 8) {
        speakingTotalsRef.current.host += 1;
        setHostSpeakingSeconds(speakingTotalsRef.current.host);
      }
      if (levelsRef.current.inputLevel > 8) {
        speakingTotalsRef.current.guest += 1;
        setGuestSpeakingSeconds(speakingTotalsRef.current.guest);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [streamStatus]);

  useEffect(() => {
    if (streamStatus !== 'live' && streamStatus !== 'paused') return;
    const speakerTimer = setInterval(() => {
      sendSignal({
        type: 'speaker_activity',
        activeSpeaker,
        hostName: profile?.displayName || 'DC Live',
        guestName: guestName.trim() || 'Google Meet Guest',
        hostLevel: levelsRef.current.micLevel,
        guestLevel: levelsRef.current.inputLevel,
        hostSpeakingSeconds: speakingTotalsRef.current.host,
        guestSpeakingSeconds: speakingTotalsRef.current.guest,
      });
    }, 1500);
    return () => clearInterval(speakerTimer);
  }, [streamStatus, activeSpeaker, guestName, profile?.displayName, sendSignal]);

  useEffect(() => {
    if (streamStatus !== 'live' && streamStatus !== 'paused') return;
    const statsTimer = setInterval(async () => {
      const firstPeer = peersRef.current.values().next().value as RTCPeerConnection | undefined;
      let currentBitrate = 128;
      let currentRtt = 25;
      if (firstPeer) {
        try {
          const stats = await firstPeer.getStats();
          stats.forEach((report) => {
            if (report.type === 'outbound-rtp' && report.bytesSent) {
              currentBitrate = Math.min(
                320,
                Math.max(48, Math.round((report.bytesSent * 8) / 1000 / 5))
              );
            }
            if (
              report.type === 'candidate-pair' &&
              typeof report.currentRoundTripTime === 'number'
            ) {
              currentRtt = Math.round(report.currentRoundTripTime * 1000);
            }
          });
        } catch {
          // ignore
        }
      }
      setBitrateKbps(currentBitrate);
      setLatencyMs(currentRtt);
      sendSignal({
        type: 'stream_health',
        bitrateKbps: currentBitrate,
        latencyMs: currentRtt,
        connectionQuality,
      });
    }, 5000);
    return () => clearInterval(statsTimer);
  }, [streamStatus, connectionQuality, sendSignal]);

  const handleSignalMessage = useCallback(
    async (msg: Record<string, any>) => {
      if (streamStatus !== 'live' && streamStatus !== 'paused') return;

      if (msg.type === 'webrtc_listener_joined' && typeof msg.listenerId === 'string') {
        const listenerId = msg.listenerId;
        const stream = outputStreamRef.current;
        if (!stream) return;

        const existingPc = peersRef.current.get(listenerId);
        if (existingPc) existingPc.close();

        const pc = new RTCPeerConnection(RTC_CONFIG);
        peersRef.current.set(listenerId, pc);

        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            sendSignal({
              type: 'webrtc_ice',
              listenerId,
              candidate: event.candidate,
            });
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
            pc.close();
            peersRef.current.delete(listenerId);
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({
          type: 'webrtc_offer',
          listenerId,
          sdp: offer,
        });
      } else if (msg.type === 'webrtc_answer' && typeof msg.listenerId === 'string') {
        const pc = peersRef.current.get(msg.listenerId);
        if (pc && msg.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const queued = pendingIceRef.current.get(msg.listenerId) || [];
          pendingIceRef.current.delete(msg.listenerId);
          for (const cand of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
        }
      } else if (msg.type === 'webrtc_ice' && typeof msg.listenerId === 'string') {
        const pc = peersRef.current.get(msg.listenerId);
        if (pc && msg.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
          } else {
            const list = pendingIceRef.current.get(msg.listenerId) || [];
            list.push(msg.candidate);
            pendingIceRef.current.set(msg.listenerId, list);
          }
        }
      } else if (msg.type === 'webrtc_listener_left' && typeof msg.listenerId === 'string') {
        pendingIceRef.current.delete(msg.listenerId);
        const pc = peersRef.current.get(msg.listenerId);
        if (pc) {
          pc.close();
          peersRef.current.delete(msg.listenerId);
        }
      }
    },
    [streamStatus, sendSignal]
  );

  const connectGoogleMeet = async () => {
    setError(null);
    if (!engineRef.current) return;
    try {
      const { label } = await engineRef.current.connectGoogleMeetTab(() => {
        setTabConnected(false);
        setTabLabel(null);
        setVideoTrack(null);
        setPermissionStatus('disconnected');
        setError(
          'Google Meet tab sharing stopped. Reconnect your Google Meet tab or end the broadcast.'
        );
      });
      setTabConnected(true);
      setTabLabel(label);
      setVideoTrack(engineRef.current.getVideoTrack());
      setPermissionStatus('granted');
    } catch (err) {
      setTabConnected(false);
      setPermissionStatus('denied');
      setError(err instanceof Error ? err.message : 'Failed to connect Google Meet audio.');
    }
  };

  const setBroadcastMode = async (mode: BroadcastMode) => {
    setBroadcastModeState(mode);
    setError(null);
    if (mode === 'host-guest-conversation') {
      setCategory('Host + Guest Live');
      if (!micEnabled && engineRef.current) {
        try {
          await engineRef.current.setMicrophoneEnabled(true);
          setMicEnabled(true);
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : 'Microphone permission is needed for Host + Guest Conversation mode.'
          );
        }
      }
    } else {
      setCategory('Google Meet Audio');
      if (micEnabled && engineRef.current) {
        await engineRef.current.setMicrophoneEnabled(false);
        setMicEnabled(false);
      }
    }
  };

  const toggleMic = async () => {
    if (!engineRef.current) return;
    setError(null);
    try {
      const next = !micEnabled;
      await engineRef.current.setMicrophoneEnabled(next);
      setMicEnabled(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Microphone unavailable.');
    }
  };

  const toggleBgm = () => {
    if (!engineRef.current) return;
    const next = !bgmEnabled;
    if (next && !bgmFile) {
      setError('Select an optional local audio file first to enable background music.');
      return;
    }
    setError(null);
    engineRef.current.setBackgroundMusicEnabled(next);
    setBgmEnabled(next);
  };

  const setBgmFile = (file: File | null) => {
    setBgmFileState(file);
    if (file && engineRef.current) {
      engineRef.current.setBackgroundMusicFile(file, bgmEnabled);
    }
  };

  const toggleMonitoring = () => {
    const next = !monitoring;
    setMonitoring(next);
    engineRef.current?.setMonitoring(next);
  };

  const setMasterVolume = (v: number) => {
    setMasterVolumeState(v);
    engineRef.current?.setMasterVolume(v);
  };

  const toggleTranscription = () => {
    if (transcriptionEnabled) {
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      setTranscriptionEnabled(false);
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Live speech transcription requires Google Chrome or Microsoft Edge.');
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const text = event.results[i][0]?.transcript?.trim();
          if (text) {
            sendSignal({
              type: 'transcript',
              speaker: profile?.displayName || 'Host / Meet',
              text,
            });
          }
        }
      }
    };
    rec.onerror = () => {};
    rec.onend = () => {
      if (speechRecRef.current) {
        try {
          speechRecRef.current.start();
        } catch {
          // ignore
        }
      }
    };
    rec.start();
    speechRecRef.current = rec;
    setTranscriptionEnabled(true);
  };

  const goLive = async (
    onBroadcastChanged: (b: BroadcastRecord | null) => void,
    meetUrl?: string
  ) => {
    setError(null);
    if (!profile || (profile.role !== 'broadcaster' && profile.role !== 'admin')) {
      setError('Please sign in with an authorised Broadcaster or Admin account first.');
      return;
    }
    if (!consentConfirmed) {
      setError('Please confirm the pre-broadcast consent notice before going live.');
      return;
    }
    if (!engineRef.current?.hasTabAudio()) {
      setError(
        'Google Meet tab audio is not connected. Click "Connect Google Meet Audio" and enable "Share tab audio".'
      );
      return;
    }
    await engineRef.current.ensureAudioResumed().catch(() => {});
    engineRef.current.setMuted(false);
    if (broadcastMode === 'host-guest-conversation' && !micEnabled && engineRef.current) {
      try {
        await engineRef.current.setMicrophoneEnabled(true);
        setMicEnabled(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Host Microphone is required for Live Host + Guest Conversation mode.'
        );
        return;
      }
    }
    const outputStream = engineRef.current.getOutputMediaStream(false);
    if (!outputStream) {
      setError('No processed audio output track available from Web Audio mixer.');
      return;
    }

    setStreamStatus('connecting');
    try {
      const { broadcast } = await api.startBroadcast({
        programmeId: programmeId || undefined,
        programmeName,
        category,
        consentConfirmed: true,
        recordingConsented: recordingEnabled,
        meetUrl: meetUrl?.trim() || undefined,
      });
      broadcastIdRef.current = broadcast.id;
      onBroadcastChanged(broadcast);

      outputStreamRef.current = outputStream;

      if (recordingEnabled && typeof MediaRecorder !== 'undefined') {
        recordedChunksRef.current = [];
        setRecordedUrl(null);
        const recorder = new MediaRecorder(outputStream);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          setRecordedUrl(URL.createObjectURL(blob));
        };
        recorder.start(2000);
        mediaRecorderRef.current = recorder;
      }

      sendSignal({
        type: 'identify',
        role: 'broadcaster',
        name: profile.displayName,
      });

      setElapsedSeconds(0);
      speakingTotalsRef.current = { host: 0, guest: 0 };
      setHostSpeakingSeconds(0);
      setGuestSpeakingSeconds(0);
      setConnectionQuality('Excellent');
      setBitrateKbps(128);
      setLatencyMs(25);
      setStreamStatus('live');
    } catch (err) {
      setStreamStatus('error');
      if (broadcastIdRef.current) {
        await api.stopBroadcast(broadcastIdRef.current).catch(() => {});
        broadcastIdRef.current = null;
        onBroadcastChanged(null);
      }
      setError(err instanceof Error ? err.message : 'Failed to start live broadcast.');
    }
  };

  const pauseResume = async (onBroadcastChanged: (b: BroadcastRecord | null) => void) => {
    if (!broadcastIdRef.current || !engineRef.current) return;
    try {
      if (streamStatus === 'live') {
        engineRef.current.setMuted(true);
        const { broadcast } = await api.pauseBroadcast(broadcastIdRef.current);
        onBroadcastChanged(broadcast);
        setStreamStatus('paused');
      } else if (streamStatus === 'paused') {
        engineRef.current.setMuted(false);
        const { broadcast } = await api.resumeBroadcast(broadcastIdRef.current);
        onBroadcastChanged(broadcast);
        setStreamStatus('live');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update broadcast state.');
    }
  };

  const endBroadcast = async (onBroadcastChanged: (b: BroadcastRecord | null) => void) => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
    if (speechRecRef.current) {
      const rec = speechRecRef.current;
      speechRecRef.current = null;
      rec.stop();
      setTranscriptionEnabled(false);
    }

    for (const pc of peersRef.current.values()) {
      pc.close();
    }
    peersRef.current.clear();
    outputStreamRef.current = null;

    if (broadcastIdRef.current) {
      await api
        .stopBroadcast(broadcastIdRef.current, {
          hostSpeakingSeconds: speakingTotalsRef.current.host,
          guestSpeakingSeconds: speakingTotalsRef.current.guest,
        })
        .catch(() => {});
      broadcastIdRef.current = null;
      onBroadcastChanged(null);
    }
    engineRef.current?.disconnectTab();
    setTabConnected(false);
    setTabLabel(null);
    setVideoTrack(null);
    setPermissionStatus('idle');
    setStreamStatus('standby');
    setConnectionQuality('N/A');
  };

  return (
    <BroadcastContext.Provider
      value={{
        broadcastMode,
        setBroadcastMode,
        programmeId,
        setProgrammeId,
        programmeName,
        setProgrammeName,
        category,
        setCategory,
        consentConfirmed,
        setConsentConfirmed,
        tabConnected,
        tabLabel,
        permissionStatus,
        micEnabled,
        bgmEnabled,
        bgmFile,
        monitoring,
        masterVolume,
        videoTrack,
        recordingEnabled,
        setRecordingEnabled,
        recordedUrl,
        transcriptionEnabled,
        toggleTranscription,
        inputLevel,
        micLevel,
        outputLevel,
        guestName,
        setGuestName,
        activeSpeaker,
        hostSpeakingSeconds,
        guestSpeakingSeconds,
        streamStatus,
        elapsedSeconds,
        connectionQuality,
        bitrateKbps,
        latencyMs,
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
        handleSignalMessage,
        isBroadcastingLocally: streamStatus === 'live' || streamStatus === 'paused',
      }}
    >
      {children}
    </BroadcastContext.Provider>
  );
}

export function useBroadcast(): BroadcastContextValue {
  const ctx = useContext(BroadcastContext);
  if (!ctx) throw new Error('useBroadcast must be used within BroadcastProvider');
  return ctx;
}
