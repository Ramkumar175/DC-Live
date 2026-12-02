import 'package:flutter/material.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import '../../platform/screen_capture/tab_capture_service.dart';
import '../../services/livekit_meeting_service.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../theme/app_theme.dart';

class MeetingRoomScreen extends StatefulWidget {
  const MeetingRoomScreen({super.key});

  @override
  State<MeetingRoomScreen> createState() => _MeetingRoomScreenState();
}

class _MeetingRoomScreenState extends State<MeetingRoomScreen> {
  final _livekit = LiveKitMeetingService();
  final _roomCtrl = TextEditingController(text: 'dclive-studio-meeting');

  bool _inRoom = false;
  bool _capturingExternal = false;
  MediaStream? _externalStream;
  String? _status;

  @override
  void dispose() {
    _livekit.leaveRoom();
    _externalStream?.dispose();
    _roomCtrl.dispose();
    super.dispose();
  }

  Future<void> _joinDcliveRoom() async {
    setState(() => _status = null);
    try {
      await _livekit.joinMeetingRoom(
        roomName: _roomCtrl.text.trim(),
        canPublish: true,
      );
      setState(() {
        _inRoom = true;
        _status = 'Connected to DCLive LiveKit Meeting Room: ${_roomCtrl.text.trim()}';
      });
    } catch (e) {
      setState(() => _status = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _captureGoogleMeetTab({required bool audioOnly}) async {
    setState(() => _status = null);
    try {
      await _externalStream?.dispose();
      _externalStream = await captureAuthorisedMeetingMedia(audioOnly: audioOnly);
      setState(() {
        _capturingExternal = true;
        _status = audioOnly
            ? 'Captured Google Meet tab audio (audio-only mode).'
            : 'Captured Google Meet tab audio + video.';
      });
    } catch (e) {
      setState(() => _status = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/meeting'),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 960),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'DCLive Meeting Room & Google Meet Relay',
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 16),
                if (_status != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: Text(_status!, style: const TextStyle(color: AppTheme.electricBlue)),
                  ),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          '1. DCLive Native Meeting Room (LiveKit)',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _roomCtrl,
                          decoration: const InputDecoration(labelText: 'Meeting Room Name'),
                        ),
                        const SizedBox(height: 12),
                        FilledButton(
                          onPressed: _inRoom
                              ? () async {
                                  await _livekit.leaveRoom();
                                  setState(() => _inRoom = false);
                                }
                              : _joinDcliveRoom,
                          style: FilledButton.styleFrom(backgroundColor: AppTheme.purplePrimary),
                          child: Text(_inRoom ? 'Leave Meeting Room' : 'Join DCLive Meeting Room'),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          '2. Authorised Google Meet Input',
                          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'Select your Google Meet browser tab and enable "Share tab audio".',
                          style: TextStyle(color: Colors.white70, fontSize: 12),
                        ),
                        const SizedBox(height: 14),
                        Wrap(
                          spacing: 12,
                          runSpacing: 12,
                          children: [
                            FilledButton.icon(
                              onPressed: () => _captureGoogleMeetTab(audioOnly: true),
                              icon: const Icon(Icons.audiotrack),
                              label: const Text('Capture Meet Audio-Only'),
                            ),
                            OutlinedButton.icon(
                              onPressed: () => _captureGoogleMeetTab(audioOnly: false),
                              icon: const Icon(Icons.video_call),
                              label: const Text('Capture Meet Audio + Video'),
                            ),
                            if (_capturingExternal)
                              TextButton(
                                onPressed: () async {
                                  await _externalStream?.dispose();
                                  _externalStream = null;
                                  setState(() => _capturingExternal = false);
                                },
                                child: const Text('Stop Capture'),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
