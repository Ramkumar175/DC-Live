import 'package:flutter_webrtc/flutter_webrtc.dart';

/// Web browser authorised tab/screen capture for Google Meet integration.
/// In audio-only mode, video tracks are stopped immediately after user authorisation.
Future<MediaStream> captureAuthorisedMeetingMedia({
  required bool audioOnly,
}) async {
  final stream = await navigator.mediaDevices.getDisplayMedia({
    'video': true,
    'audio': {
      'echoCancellation': false,
      'noiseSuppression': false,
      'autoGainControl': false,
    },
  });

  if (audioOnly) {
    for (final vTrack in stream.getVideoTracks()) {
      await vTrack.stop();
      await stream.removeTrack(vTrack);
    }
  }

  if (stream.getAudioTracks().isEmpty) {
    for (final t in stream.getTracks()) {
      await t.stop();
    }
    throw Exception(
      'No tab audio track found. Select the Google Meet Chrome Tab and enable "Share tab audio".',
    );
  }

  return stream;
}
