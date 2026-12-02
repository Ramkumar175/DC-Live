import 'package:livekit_client/livekit_client.dart';
import '../services/supabase_service.dart';

class LiveKitMeetingService {
  Room? _room;
  Room? get room => _room;

  Future<Room> joinMeetingRoom({
    required String roomName,
    required bool canPublish,
  }) async {
    final client = SupabaseService.client;
    if (client == null) {
      throw Exception('Supabase is not configured.');
    }

    final res = await client.functions.invoke(
      'livekit-token',
      body: {
        'roomName': roomName,
        'canPublish': canPublish,
      },
    );

    if (res.status != 200 || res.data == null) {
      throw Exception('Failed to retrieve LiveKit meeting token.');
    }

    final data = Map<String, dynamic>.from(res.data as Map);
    final token = data['token'] as String;
    final url = data['url'] as String;

    final room = Room();
    await room.connect(url, token);
    _room = room;
    return room;
  }

  Future<void> leaveRoom() async {
    await _room?.disconnect();
    _room = null;
  }
}
