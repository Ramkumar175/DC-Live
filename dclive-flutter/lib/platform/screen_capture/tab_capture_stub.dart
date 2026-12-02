import 'package:flutter_webrtc/flutter_webrtc.dart';

Future<MediaStream> captureAuthorisedMeetingMedia({
  required bool audioOnly,
}) async {
  return navigator.mediaDevices.getDisplayMedia({
    'video': true,
    'audio': true,
  });
}
