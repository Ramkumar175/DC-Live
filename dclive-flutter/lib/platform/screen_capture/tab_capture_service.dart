import 'package:flutter_webrtc/flutter_webrtc.dart';

export 'tab_capture_stub.dart'
    if (dart.library.html) 'tab_capture_web.dart';

abstract class TabCaptureHelper {
  static Future<MediaStream> captureDisplayMedia({
    required bool includeVideo,
    required bool includeAudio,
  }) {
    return navigator.mediaDevices.getDisplayMedia({
      'video': includeVideo,
      'audio': includeAudio,
    });
  }
}
