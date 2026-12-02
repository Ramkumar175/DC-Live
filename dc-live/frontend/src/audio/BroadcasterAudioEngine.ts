/**
 * DC LIVE Web Audio Mixing Engine
 * Captures authorised Google Meet tab audio via getDisplayMedia(),
 * optionally mixes microphone & background music via Web Audio API,
 * measures real-time input/output audio levels, and outputs a single
 * clean MediaStreamTrack for LiveKit WebRTC publishing.
 */

export interface AudioMeterLevels {
  inputLevel: number; // 0..100 (Google Meet Guest)
  micLevel: number; // 0..100 (Host Mic)
  outputLevel: number; // 0..100 (Combined Broadcast)
}

export class BroadcasterAudioEngine {
  private audioContext: AudioContext | null = null;
  private destinationNode: MediaStreamAudioDestinationNode | null = null;
  private masterGain: GainNode | null = null;

  private tabStream: MediaStream | null = null;
  private tabVideoTrack: MediaStreamTrack | null = null;
  private tabSource: MediaStreamAudioSourceNode | null = null;
  private tabGain: GainNode | null = null;
  private inputAnalyser: AnalyserNode | null = null;

  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micGain: GainNode | null = null;

  private bgmAudioEl: HTMLAudioElement | null = null;
  private bgmSource: MediaElementAudioSourceNode | null = null;
  private bgmGain: GainNode | null = null;

  private outputAnalyser: AnalyserNode | null = null;
  private monitorGain: GainNode | null = null;

  private onTabEndedCallback: (() => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new AudioContext({ latencyHint: 'interactive' });
      this.destinationNode = this.audioContext.createMediaStreamDestination();
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = 1.0;

      this.outputAnalyser = this.audioContext.createAnalyser();
      this.outputAnalyser.fftSize = 256;

      this.monitorGain = this.audioContext.createGain();
      this.monitorGain.gain.value = 0; // Monitoring off by default to prevent echo

      this.masterGain.connect(this.outputAnalyser);
      this.outputAnalyser.connect(this.destinationNode);
      this.outputAnalyser.connect(this.monitorGain);
      this.monitorGain.connect(this.audioContext.destination);
    }
    if (this.audioContext.state === 'suspended') {
      void this.audioContext.resume();
    }
    return this.audioContext;
  }

  public async connectGoogleMeetTab(onEnded: () => void): Promise<{ label: string }> {
    this.onTabEndedCallback = onEnded;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      throw new Error(
        'Your browser does not support tab audio capture (getDisplayMedia). Please use Google Chrome or Microsoft Edge on desktop.'
      );
    }

    // Resume/create AudioContext synchronously inside user click gesture before picker opens
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true, // Required by browsers to show the tab picker
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        } as MediaTrackConstraints,
      });
    } catch (err) {
      const domErr = err as DOMException;
      if (domErr.name === 'NotAllowedError') {
        throw new Error(
          'Screen/Tab sharing permission was denied or cancelled. Click "Connect Google Meet Audio" and select your Google Meet tab.'
        );
      }
      throw new Error(domErr.message || 'Failed to capture Google Meet tab.');
    }

    // Radio-only mode: stop & discard video tracks immediately so screen video is never transmitted
    this.tabVideoTrack = null;
    for (const videoTrack of stream.getVideoTracks()) {
      videoTrack.addEventListener('ended', () => {
        this.disconnectTab();
        this.onTabEndedCallback?.();
      });
      videoTrack.stop();
      stream.removeTrack(videoTrack);
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error(
        'No audio track found! In the Chrome sharing dialog, select the "Chrome Tab" with Google Meet and make sure "Share tab audio" is switched ON.'
      );
    }

    const primaryAudioTrack = audioTracks[0];
    primaryAudioTrack.enabled = true;
    primaryAudioTrack.addEventListener('ended', () => {
      this.disconnectTab();
      this.onTabEndedCallback?.();
    });

    this.disconnectTab();
    this.tabStream = stream;

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    this.tabSource = ctx.createMediaStreamSource(stream);
    this.tabGain = ctx.createGain();
    this.tabGain.gain.value = 1.0;

    this.inputAnalyser = ctx.createAnalyser();
    this.inputAnalyser.fftSize = 256;

    this.tabSource.connect(this.inputAnalyser);
    this.inputAnalyser.connect(this.tabGain);
    this.tabGain.connect(this.masterGain!);

    return {
      label: primaryAudioTrack.label || 'Google Meet Tab Audio',
    };
  }

  public disconnectTab(): void {
    try {
      this.tabSource?.disconnect();
      this.inputAnalyser?.disconnect();
      this.tabGain?.disconnect();
    } catch {
      // ignore
    }
    this.tabStream?.getTracks().forEach((t) => t.stop());
    this.tabStream = null;
    this.tabVideoTrack = null;
    this.tabSource = null;
    this.inputAnalyser = null;
    this.tabGain = null;
  }

  public async setMicrophoneEnabled(enabled: boolean): Promise<void> {
    if (!enabled) {
      this.micSource?.disconnect();
      this.micAnalyser?.disconnect();
      this.micGain?.disconnect();
      this.micStream?.getTracks().forEach((t) => t.stop());
      this.micStream = null;
      this.micSource = null;
      this.micAnalyser = null;
      this.micGain = null;
      return;
    }

    if (this.micStream) return;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      throw new Error('Microphone unavailable or permission denied.');
    }

    const ctx = this.ensureContext();
    this.micStream = stream;
    this.micSource = ctx.createMediaStreamSource(stream);
    this.micAnalyser = ctx.createAnalyser();
    this.micAnalyser.fftSize = 256;
    this.micGain = ctx.createGain();
    this.micGain.gain.value = 0.85;

    this.micSource.connect(this.micAnalyser);
    this.micAnalyser.connect(this.micGain);
    this.micGain.connect(this.masterGain!);
  }

  public setBackgroundMusicFile(file: File | null, enabled: boolean): void {
    if (!enabled || !file) {
      if (this.bgmAudioEl) {
        this.bgmAudioEl.pause();
      }
      if (this.bgmGain) {
        this.bgmGain.gain.value = 0;
      }
      return;
    }

    const ctx = this.ensureContext();
    const url = URL.createObjectURL(file);

    if (!this.bgmAudioEl) {
      this.bgmAudioEl = new Audio();
      this.bgmAudioEl.loop = true;
      this.bgmAudioEl.crossOrigin = 'anonymous';
      this.bgmSource = ctx.createMediaElementSource(this.bgmAudioEl);
      this.bgmGain = ctx.createGain();
      this.bgmGain.gain.value = 0.18;
      this.bgmSource.connect(this.bgmGain);
      this.bgmGain.connect(this.masterGain!);
    }

    this.bgmAudioEl.src = url;
    this.bgmGain!.gain.value = 0.18;
    void this.bgmAudioEl.play();
  }

  public setBackgroundMusicEnabled(enabled: boolean): void {
    if (!this.bgmAudioEl || !this.bgmGain) return;
    if (enabled) {
      this.bgmGain.gain.value = 0.18;
      void this.bgmAudioEl.play();
    } else {
      this.bgmAudioEl.pause();
      this.bgmGain.gain.value = 0;
    }
  }

  public setMasterVolume(volume: number): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1.5, volume));
    }
  }

  public setMonitoring(enabled: boolean): void {
    if (this.monitorGain) {
      this.monitorGain.gain.value = enabled ? 0.65 : 0;
    }
  }

  public setMuted(muted: boolean): void {
    if (this.tabGain) {
      this.tabGain.gain.value = muted ? 0 : 1.0;
    }
  }

  public async ensureAudioResumed(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  }

  public getOutputAudioTrack(): MediaStreamTrack | null {
    const stream = this.destinationNode?.stream;
    if (!stream) return null;
    const tracks = stream.getAudioTracks();
    return tracks.length > 0 ? tracks[0] : null;
  }

  public getVideoTrack(): MediaStreamTrack | null {
    if (this.tabVideoTrack && this.tabVideoTrack.readyState === 'live') {
      return this.tabVideoTrack;
    }
    return null;
  }

  public getOutputMediaStream(includeVideo = true): MediaStream | null {
    const audioTrack = this.getOutputAudioTrack();
    if (!audioTrack) return null;
    const tracks: MediaStreamTrack[] = [audioTrack];
    const videoTrack = includeVideo ? this.getVideoTrack() : null;
    if (videoTrack) {
      tracks.push(videoTrack);
    }
    return new MediaStream(tracks);
  }

  public hasTabAudio(): boolean {
    return Boolean(
      this.tabStream &&
        this.tabStream.getAudioTracks().some((t) => t.readyState === 'live')
    );
  }

  private computeLevel(analyser: AnalyserNode | null): number {
    if (!analyser) return 0;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    let sumSquares = 0;
    for (let i = 0; i < data.length; i++) {
      const normalized = (data[i] - 128) / 128;
      sumSquares += normalized * normalized;
    }
    const rms = Math.sqrt(sumSquares / data.length);
    return Math.min(100, Math.round(rms * 280));
  }

  public getMeterLevels(): AudioMeterLevels {
    return {
      inputLevel: this.computeLevel(this.inputAnalyser),
      micLevel: this.computeLevel(this.micAnalyser),
      outputLevel: this.computeLevel(this.outputAnalyser),
    };
  }

  public dispose(): void {
    this.disconnectTab();
    void this.setMicrophoneEnabled(false);
    if (this.bgmAudioEl) {
      this.bgmAudioEl.pause();
      this.bgmAudioEl.src = '';
    }
    if (this.audioContext) {
      void this.audioContext.close();
      this.audioContext = null;
    }
    this.destinationNode = null;
    this.masterGain = null;
    this.outputAnalyser = null;
    this.monitorGain = null;
  }
}
