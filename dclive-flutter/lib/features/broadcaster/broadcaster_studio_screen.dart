import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import '../../core/constants/app_constants.dart';
import '../../platform/screen_capture/tab_capture_service.dart';
import '../../repositories/auth_repository.dart';
import '../../repositories/broadcast_repository.dart';
import '../../services/mediamtx_webrtc_service.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../shared/widgets/live_badge.dart';
import '../../theme/app_theme.dart';

class BroadcasterStudioScreen extends ConsumerStatefulWidget {
  const BroadcasterStudioScreen({super.key});

  @override
  ConsumerState<BroadcasterStudioScreen> createState() => _BroadcasterStudioScreenState();
}

class _BroadcasterStudioScreenState extends ConsumerState<BroadcasterStudioScreen> {
  final _webrtc = MediaMtxWebRtcService();
  final _previewRenderer = RTCVideoRenderer();
  final _titleCtrl = TextEditingController(text: 'DCLive Live Show');

  String _mode = 'audio_only'; // audio_only | video_only | audio_video
  String _streamPath = AppConstants.radioMainPath;
  bool _micMuted = false;
  bool _cameraEnabled = false;
  bool _serverConfirmedLive = false;
  bool _connecting = false;
  bool _consentConfirmed = false;

  MediaStream? _localStream;
  String? _activeBroadcastId;
  int _elapsedSeconds = 0;
  Timer? _timer;
  String? _error;

  @override
  void initState() {
    super.initState();
    _previewRenderer.initialize();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _stopBroadcast();
    _previewRenderer.dispose();
    _titleCtrl.dispose();
    super.dispose();
  }

  Future<void> _captureLocalMedia({bool useTabCapture = false}) async {
    setState(() => _error = null);
    try {
      await _localStream?.dispose();
      if (useTabCapture) {
        _localStream = await captureAuthorisedMeetingMedia(
          audioOnly: _mode == 'audio_only',
        );
      } else {
        _localStream = await navigator.mediaDevices.getUserMedia({
          'audio': _mode != 'video_only',
          'video': _mode != 'audio_only',
        });
      }
      _previewRenderer.srcObject = _localStream;
      setState(() {
        _cameraEnabled = _localStream!.getVideoTracks().isNotEmpty;
      });
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _startBroadcast() async {
    final profile = ref.read(authProfileProvider).valueOrNull;
    if (profile == null || !profile.role.canBroadcast) {
      setState(() => _error = 'Sign in with an authorised Broadcaster or Admin account.');
      return;
    }
    if (!_consentConfirmed) {
      setState(() => _error = 'Confirm broadcast consent before going live.');
      return;
    }
    if (_localStream == null) {
      setState(() => _error = 'Capture microphone, camera, or tab audio first.');
      return;
    }

    setState(() {
      _connecting = true;
      _error = null;
      _serverConfirmedLive = false;
    });

    try {
      final repo = ref.read(broadcastRepositoryProvider);
      final broadcast = await repo.createBroadcastRecord(
        presenterId: profile.id,
        presenterName: profile.displayName,
        title: _titleCtrl.text.trim().isEmpty ? 'DCLive Broadcast' : _titleCtrl.text.trim(),
        mode: _mode,
        streamPath: _streamPath,
      );
      _activeBroadcastId = broadcast.id;

      final auth = await repo.requestPublishToken(
        streamPath: _streamPath,
        protocol: 'webrtc',
        broadcastId: broadcast.id,
      );

      // Only mark LIVE after MediaMTX confirms publishing!
      await _webrtc.publishStream(
        streamPath: auth['streamPath']!,
        publishToken: auth['publishToken']!,
        localStream: _localStream!,
      );

      await repo.markBroadcastLive(broadcast.id);

      _elapsedSeconds = 0;
      _timer?.cancel();
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted) setState(() => _elapsedSeconds++);
      });

      setState(() {
        _serverConfirmedLive = true;
        _connecting = false;
      });
    } catch (e) {
      if (_activeBroadcastId != null) {
        await ref.read(broadcastRepositoryProvider).endBroadcast(_activeBroadcastId!, 0);
        _activeBroadcastId = null;
      }
      setState(() {
        _serverConfirmedLive = false;
        _connecting = false;
        _error = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _stopBroadcast() async {
    _timer?.cancel();
    await _webrtc.stop();
    if (_activeBroadcastId != null) {
      await ref
          .read(broadcastRepositoryProvider)
          .endBroadcast(_activeBroadcastId!, _elapsedSeconds);
      _activeBroadcastId = null;
    }
    await _localStream?.dispose();
    _localStream = null;
    _previewRenderer.srcObject = null;
    if (mounted) {
      setState(() {
        _serverConfirmedLive = false;
        _connecting = false;
        _elapsedSeconds = 0;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/broadcaster'),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1080),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'DCLive Broadcaster Studio',
                      style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                    ),
                    LiveBadge(
                      isLive: _serverConfirmedLive,
                      label: _serverConfirmedLive
                          ? 'LIVE • ${_elapsedSeconds}s'
                          : _connecting
                              ? 'CONNECTING...'
                              : 'STANDBY',
                    ),
                  ],
                ),
                if (_error != null) ...[
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppTheme.liveRed.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppTheme.liveRed.withValues(alpha: 0.4)),
                    ),
                    child: Text(_error!, style: const TextStyle(color: Colors.white)),
                  ),
                ],
                const SizedBox(height: 20),
                Wrap(
                  spacing: 20,
                  runSpacing: 20,
                  children: [
                    SizedBox(
                      width: 500,
                      child: Card(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              const Text('1. Source & Mode',
                                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                              const SizedBox(height: 14),
                              DropdownButtonFormField<String>(
                                value: _mode,
                                decoration: const InputDecoration(labelText: 'Broadcast Mode'),
                                items: const [
                                  DropdownMenuItem(value: 'audio_only', child: Text('Audio-Only (Radio)')),
                                  DropdownMenuItem(value: 'video_only', child: Text('Video-Only')),
                                  DropdownMenuItem(value: 'audio_video', child: Text('Audio + Video (Live TV)')),
                                ],
                                onChanged: _serverConfirmedLive
                                    ? null
                                    : (v) {
                                        if (v != null) {
                                          setState(() {
                                            _mode = v;
                                            _streamPath = v == 'audio_only'
                                                ? AppConstants.radioMainPath
                                                : AppConstants.tvMainPath;
                                          });
                                        }
                                      },
                              ),
                              const SizedBox(height: 14),
                              Wrap(
                                spacing: 10,
                                runSpacing: 10,
                                children: [
                                  FilledButton.icon(
                                    onPressed: () => _captureLocalMedia(useTabCapture: false),
                                    icon: const Icon(Icons.mic),
                                    label: const Text('Mic / Camera'),
                                  ),
                                  OutlinedButton.icon(
                                    onPressed: () => _captureLocalMedia(useTabCapture: true),
                                    icon: const Icon(Icons.tab),
                                    label: const Text('Browser Tab / Screen'),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),
                              if (_cameraEnabled)
                                AspectRatio(
                                  aspectRatio: 16 / 9,
                                  child: RTCVideoView(_previewRenderer, mirror: true),
                                ),
                              Row(
                                children: [
                                  IconButton(
                                    onPressed: () {
                                      setState(() => _micMuted = !_micMuted);
                                      for (final t in _localStream?.getAudioTracks() ?? []) {
                                        t.enabled = !_micMuted;
                                      }
                                    },
                                    icon: Icon(_micMuted ? Icons.mic_off : Icons.mic),
                                  ),
                                  Text(_micMuted ? 'Mic Muted' : 'Mic Active'),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    SizedBox(
                      width: 500,
                      child: Card(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              const Text('2. Broadcast Controls',
                                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                              const SizedBox(height: 14),
                              TextField(
                                controller: _titleCtrl,
                                enabled: !_serverConfirmedLive,
                                decoration: const InputDecoration(labelText: 'Programme Title'),
                              ),
                              const SizedBox(height: 14),
                              CheckboxListTile(
                                value: _consentConfirmed,
                                onChanged: _serverConfirmedLive
                                    ? null
                                    : (v) => setState(() => _consentConfirmed = v ?? false),
                                title: const Text(
                                  'I confirm participants are informed and authorised for live broadcast.',
                                  style: TextStyle(fontSize: 12),
                                ),
                              ),
                              const SizedBox(height: 16),
                              if (!_serverConfirmedLive)
                                FilledButton(
                                  onPressed: _connecting ? null : _startBroadcast,
                                  style: FilledButton.styleFrom(
                                    backgroundColor: AppTheme.liveRed,
                                    padding: const EdgeInsets.symmetric(vertical: 18),
                                  ),
                                  child: Text(_connecting ? 'PUBLISHING TO MEDIAMTX...' : 'START BROADCAST'),
                                )
                              else
                                FilledButton(
                                  onPressed: _stopBroadcast,
                                  style: FilledButton.styleFrom(
                                    backgroundColor: Colors.grey.shade800,
                                    padding: const EdgeInsets.symmetric(vertical: 18),
                                  ),
                                  child: const Text('STOP BROADCAST'),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
