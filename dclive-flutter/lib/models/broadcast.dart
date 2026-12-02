class Broadcast {
  final String id;
  final String? channelId;
  final String? programmeId;
  final String presenterId;
  final String presenterName;
  final String title;
  final String mode; // audio_only | video_only | audio_video | meeting_relay
  final String status; // starting | live | paused | ended | failed
  final String streamPath;
  final DateTime startedAt;
  final DateTime? endedAt;
  final int durationSeconds;
  final int peakListeners;
  final int peakViewers;

  const Broadcast({
    required this.id,
    this.channelId,
    this.programmeId,
    required this.presenterId,
    required this.presenterName,
    required this.title,
    required this.mode,
    required this.status,
    required this.streamPath,
    required this.startedAt,
    this.endedAt,
    required this.durationSeconds,
    required this.peakListeners,
    required this.peakViewers,
  });

  bool get isLive => status == 'live';

  factory Broadcast.fromJson(Map<String, dynamic> json) {
    return Broadcast(
      id: json['id'] as String,
      channelId: json['channel_id'] as String?,
      programmeId: json['programme_id'] as String?,
      presenterId: json['presenter_id'] as String,
      presenterName: (json['presenter_name'] as String?) ?? 'Presenter',
      title: (json['title'] as String?) ?? 'DCLive Broadcast',
      mode: (json['mode'] as String?) ?? 'audio_only',
      status: (json['status'] as String?) ?? 'starting',
      streamPath: (json['stream_path'] as String?) ?? '/radio/main',
      startedAt: DateTime.tryParse((json['started_at'] as String?) ?? '') ?? DateTime.now(),
      endedAt: json['ended_at'] != null ? DateTime.tryParse(json['ended_at'] as String) : null,
      durationSeconds: (json['duration_seconds'] as int?) ?? 0,
      peakListeners: (json['peak_listeners'] as int?) ?? 0,
      peakViewers: (json['peak_viewers'] as int?) ?? 0,
    );
  }
}
