import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:just_audio/just_audio.dart';
import '../../config/env_config.dart';
import '../../core/constants/app_constants.dart';
import '../../repositories/broadcast_repository.dart';
import '../../services/mediamtx_webrtc_service.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../shared/widgets/live_badge.dart';
import '../../shared/widgets/waveform_visualizer.dart';
import '../../theme/app_theme.dart';

class RadioPlayerScreen extends ConsumerStatefulWidget {
  const RadioPlayerScreen({super.key});

  @override
  ConsumerState<RadioPlayerScreen> createState() => _RadioPlayerScreenState();
}

class _RadioPlayerScreenState extends ConsumerState<RadioPlayerScreen> {
  final _webrtc = MediaMtxWebRtcService();
  final _hlsPlayer = AudioPlayer();

  bool _playing = false;
  bool _connecting = false;
  bool _muted = false;
  double _volume = 0.85;
  String _status = 'Ready to connect to live stream';
  String? _error;

  @override
  void dispose() {
    _webrtc.stop();
    _hlsPlayer.dispose();
    super.dispose();
  }

  Future<void> _togglePlay() async {
    if (_playing || _connecting) {
      await _webrtc.stop();
      await _hlsPlayer.stop();
      setState(() {
        _playing = false;
        _connecting = false;
        _status = 'Paused';
      });
      return;
    }

    setState(() {
      _connecting = true;
      _error = null;
      _status = 'Connecting to MediaMTX WebRTC (/radio/main)...';
    });

    try {
      await _webrtc.subscribeStream(
        streamPath: AppConstants.radioMainPath,
        receiveAudio: true,
        receiveVideo: false,
      );
      setState(() {
        _playing = true;
        _connecting = false;
        _status = 'Connected • Live WebRTC Audio';
      });
    } catch (_) {
      // Fallback to MediaMTX HLS live stream
      try {
        final hlsUrl = '${EnvConfig.mediaMtxHlsUrl}${AppConstants.radioMainPath}/index.m3u8';
        await _hlsPlayer.setUrl(hlsUrl);
        await _hlsPlayer.setVolume(_muted ? 0 : _volume);
        await _hlsPlayer.play();
        setState(() {
          _playing = true;
          _connecting = false;
          _status = 'Connected • Live HLS Audio';
        });
      } catch (e) {
        setState(() {
          _playing = false;
          _connecting = false;
          _status = 'Stream offline';
          _error = 'No live radio broadcast is active on MediaMTX (${e.toString()}).';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final activeBroadcast = ref.watch(activeRadioBroadcastProvider).valueOrNull;
    final isOnAir = activeBroadcast?.isLive ?? false;

    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/radio'),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 640),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        LiveBadge(isLive: isOnAir),
                        Text(
                          '${activeBroadcast?.peakListeners ?? 0} listeners',
                          style: const TextStyle(color: AppTheme.electricBlue, fontSize: 12),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    Container(
                      width: 112,
                      height: 112,
                      decoration: BoxDecoration(
                        gradient: AppTheme.purpleGradient,
                        borderRadius: BorderRadius.circular(28),
                      ),
                      child: const Icon(Icons.radio, color: Colors.white, size: 54),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      activeBroadcast?.title ?? 'DCLive Online Radio',
                      style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      activeBroadcast != null
                          ? 'Presenter: ${activeBroadcast.presenterName}'
                          : AppConstants.tagline,
                      style: const TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      _status,
                      style: const TextStyle(color: AppTheme.electricBlue, fontSize: 12),
                    ),
                    const SizedBox(height: 20),
                    WaveformVisualizer(isAnimating: _playing),
                    if (_error != null) ...[
                      const SizedBox(height: 16),
                      Text(
                        _error!,
                        style: const TextStyle(color: AppTheme.liveRed, fontSize: 12),
                        textAlign: TextAlign.center,
                      ),
                    ],
                    const SizedBox(height: 24),
                    FilledButton.icon(
                      onPressed: _connecting ? null : _togglePlay,
                      icon: Icon(_playing ? Icons.pause : Icons.play_arrow),
                      label: Text(
                        _playing
                            ? 'PAUSE RADIO'
                            : _connecting
                                ? 'CONNECTING...'
                                : 'PLAY LIVE RADIO',
                      ),
                      style: FilledButton.styleFrom(
                        backgroundColor: _playing ? AppTheme.liveRed : AppTheme.purplePrimary,
                        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 18),
                      ),
                    ),
                    const SizedBox(height: 20),
                    Row(
                      children: [
                        IconButton(
                          onPressed: () {
                            setState(() => _muted = !_muted);
                            _hlsPlayer.setVolume(_muted ? 0 : _volume);
                          },
                          icon: Icon(_muted ? Icons.volume_off : Icons.volume_up),
                        ),
                        Expanded(
                          child: Slider(
                            value: _muted ? 0 : _volume,
                            onChanged: (v) {
                              setState(() {
                                _muted = false;
                                _volume = v;
                              });
                              _hlsPlayer.setVolume(v);
                            },
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
