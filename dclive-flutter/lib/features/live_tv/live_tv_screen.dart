import 'package:flutter/material.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import '../../core/constants/app_constants.dart';
import '../../models/chat_message.dart';
import '../../services/mediamtx_webrtc_service.dart';
import '../../services/realtime_chat_service.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../shared/widgets/live_badge.dart';
import '../../theme/app_theme.dart';

class LiveTvScreen extends StatefulWidget {
  const LiveTvScreen({super.key});

  @override
  State<LiveTvScreen> createState() => _LiveTvScreenState();
}

class _LiveTvScreenState extends State<LiveTvScreen> {
  final _webrtc = MediaMtxWebRtcService();
  final _chatService = RealtimeChatService();
  final _renderer = RTCVideoRenderer();
  final _chatCtrl = TextEditingController();

  bool _connected = false;
  String _quality = 'Auto (WebRTC)';
  String? _error;

  @override
  void initState() {
    super.initState();
    _renderer.initialize();
  }

  @override
  void dispose() {
    _webrtc.stop();
    _renderer.dispose();
    _chatCtrl.dispose();
    super.dispose();
  }

  Future<void> _watchLive() async {
    setState(() => _error = null);
    try {
      final stream = await _webrtc.subscribeStream(
        streamPath: AppConstants.tvMainPath,
        receiveAudio: true,
        receiveVideo: true,
      );
      _renderer.srcObject = stream;
      setState(() => _connected = true);
    } catch (e) {
      setState(() {
        _connected = false;
        _error = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width >= 900;

    final playerCard = Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                LiveBadge(isLive: _connected, label: _connected ? 'LIVE TV' : 'STANDBY'),
                DropdownButton<String>(
                  value: _quality,
                  dropdownColor: AppTheme.studioPanel,
                  items: const [
                    DropdownMenuItem(value: 'Auto (WebRTC)', child: Text('Auto (WebRTC)')),
                    DropdownMenuItem(value: '720p (HLS)', child: Text('720p (HLS)')),
                    DropdownMenuItem(value: '480p (HLS)', child: Text('480p (HLS)')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _quality = v);
                  },
                ),
              ],
            ),
            const SizedBox(height: 16),
            AspectRatio(
              aspectRatio: 16 / 9,
              child: Container(
                decoration: BoxDecoration(
                  color: Colors.black,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: _connected
                    ? RTCVideoView(_renderer, objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitContain)
                    : const Center(
                        child: Icon(Icons.live_tv, color: Colors.white24, size: 64),
                      ),
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: AppTheme.liveRed, fontSize: 12)),
            ],
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _watchLive,
              icon: const Icon(Icons.play_circle),
              label: Text(_connected ? 'Reconnect Live TV' : 'Watch DCLive TV'),
              style: FilledButton.styleFrom(backgroundColor: AppTheme.purplePrimary),
            ),
          ],
        ),
      ),
    );

    final chatCard = Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('Live TV Chat', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
            const Divider(),
            SizedBox(
              height: 320,
              child: StreamBuilder<List<ChatMessage>>(
                stream: _chatService.watchChannelChat('tv-main'),
                builder: (context, snapshot) {
                  final msgs = snapshot.data ?? [];
                  if (msgs.isEmpty) {
                    return const Center(
                      child: Text('No chat messages yet.', style: TextStyle(color: Colors.white54)),
                    );
                  }
                  return ListView.builder(
                    itemCount: msgs.length,
                    itemBuilder: (context, i) {
                      final m = msgs[i];
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Text('${m.senderName}: ${m.message}',
                            style: const TextStyle(fontSize: 12)),
                      );
                    },
                  );
                },
              ),
            ),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _chatCtrl,
                    decoration: const InputDecoration(hintText: 'Send message...'),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: () async {
                    if (_chatCtrl.text.trim().isEmpty) return;
                    try {
                      await _chatService.sendMessage(
                        channelSlug: 'tv-main',
                        senderName: 'Viewer',
                        message: _chatCtrl.text,
                      );
                      _chatCtrl.clear();
                    } catch (e) {
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text(e.toString())),
                        );
                      }
                    }
                  },
                  icon: const Icon(Icons.send),
                ),
              ],
            ),
          ],
        ),
      ),
    );

    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/live-tv'),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: isWide
            ? Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 2, child: playerCard),
                  const SizedBox(width: 20),
                  Expanded(flex: 1, child: chatCard),
                ],
              )
            : Column(children: [playerCard, const SizedBox(height: 16), chatCard]),
      ),
    );
  }
}
