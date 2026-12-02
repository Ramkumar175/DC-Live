import 'package:flutter_webrtc/flutter_webrtc.dart';
import 'package:http/http.dart' as http;
import '../config/env_config.dart';

/// Real MediaMTX WHIP (Publish) & WHEP (Playback) WebRTC Client.
/// Never reports LIVE unless MediaMTX confirms publishing with HTTP 201.
class MediaMtxWebRtcService {
  RTCPeerConnection? _peerConnection;
  String? _sessionResourceUrl;

  Future<void> publishStream({
    required String streamPath,
    required String publishToken,
    required MediaStream localStream,
    void Function(RTCPeerConnectionState state)? onConnectionState,
  }) async {
    await stop();

    final pc = await createPeerConnection({
      'iceServers': [
        {'urls': 'stun:stun.l.google.com:19302'},
      ],
    });
    _peerConnection = pc;

    pc.onConnectionState = (state) {
      onConnectionState?.call(state);
    };

    for (final track in localStream.getTracks()) {
      await pc.addTrack(track, localStream);
    }

    final offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    final cleanPath = streamPath.replaceFirst(RegExp(r'^/'), '');
    final whipUrl = Uri.parse('${EnvConfig.mediaMtxWebRtcUrl}/$cleanPath/whip');

    final response = await http.post(
      whipUrl,
      headers: {
        'Content-Type': 'application/sdp',
        'Authorization': 'Bearer $publishToken',
      },
      body: offer.sdp,
    );

    if (response.statusCode != 201 && response.statusCode != 200) {
      await stop();
      throw Exception(
        'MediaMTX rejected publishing (${response.statusCode}): ${response.body}',
      );
    }

    _sessionResourceUrl = response.headers['location'];
    await pc.setRemoteDescription(
      RTCSessionDescription(response.body, 'answer'),
    );
  }

  Future<MediaStream> subscribeStream({
    required String streamPath,
    required bool receiveAudio,
    required bool receiveVideo,
    void Function(RTCPeerConnectionState state)? onConnectionState,
  }) async {
    await stop();

    final pc = await createPeerConnection({
      'iceServers': [
        {'urls': 'stun:stun.l.google.com:19302'},
      ],
    });
    _peerConnection = pc;

    pc.onConnectionState = (state) {
      onConnectionState?.call(state);
    };

    if (receiveAudio) {
      await pc.addTransceiver(
        kind: RTCRtpMediaType.RTCRtpMediaTypeAudio,
        init: RTCRtpTransceiverInit(direction: TransceiverDirection.RecvOnly),
      );
    }
    if (receiveVideo) {
      await pc.addTransceiver(
        kind: RTCRtpMediaType.RTCRtpMediaTypeVideo,
        init: RTCRtpTransceiverInit(direction: TransceiverDirection.RecvOnly),
      );
    }

    final remoteStream = await createLocalMediaStream('dclive_remote');
    pc.onTrack = (event) {
      if (event.streams.isNotEmpty) {
        for (final track in event.streams.first.getTracks()) {
          remoteStream.addTrack(track);
        }
      } else {
        remoteStream.addTrack(event.track);
      }
    };

    final offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    final cleanPath = streamPath.replaceFirst(RegExp(r'^/'), '');
    final whepUrl = Uri.parse('${EnvConfig.mediaMtxWebRtcUrl}/$cleanPath/whep');

    final response = await http.post(
      whepUrl,
      headers: {'Content-Type': 'application/sdp'},
      body: offer.sdp,
    );

    if (response.statusCode != 201 && response.statusCode != 200) {
      await stop();
      throw Exception(
        'Stream is offline or unavailable (${response.statusCode}).',
      );
    }

    _sessionResourceUrl = response.headers['location'];
    await pc.setRemoteDescription(
      RTCSessionDescription(response.body, 'answer'),
    );

    return remoteStream;
  }

  Future<void> stop() async {
    if (_sessionResourceUrl != null) {
      try {
        await http.delete(Uri.parse(_sessionResourceUrl!));
      } catch (_) {}
      _sessionResourceUrl = null;
    }
    await _peerConnection?.close();
    _peerConnection = null;
  }
}
