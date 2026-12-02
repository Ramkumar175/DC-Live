import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/broadcast.dart';
import '../models/programme.dart';
import '../services/supabase_service.dart';

class BroadcastRepository {
  Future<Broadcast?> fetchActiveBroadcast({String? streamPath}) async {
    final client = SupabaseService.client;
    if (client == null) return null;

    var query = client
        .from('broadcasts')
        .select()
        .eq('status', 'live');

    if (streamPath != null) {
      query = query.eq('stream_path', streamPath);
    }

    final data = await query
        .order('start_time', ascending: false)
        .limit(1)
        .maybeSingle();

    if (data == null) return null;
    return Broadcast.fromJson({
      ...data,
      'presenter_id': data['host_uid'],
      'presenter_name': data['host_name'],
      'title': data['programme_name'],
      'stream_path': data['room_name'] ?? '/radio/main',
      'started_at': data['start_time'],
    });
  }

  Future<int> fetchActiveListenerCount() async {
    final client = SupabaseService.client;
    if (client == null) return 0;

    final rows = await client
        .from('listeners')
        .select('id')
        .eq('active', true);

    return rows.length;
  }

  Future<Map<String, String>> requestPublishToken({
    required String streamPath,
    required String protocol,
    String? broadcastId,
  }) async {
    final client = SupabaseService.client;
    if (client == null) {
      throw Exception('Supabase is not configured.');
    }

    final res = await client.functions.invoke(
      'stream-auth',
      body: {
        'streamPath': streamPath,
        'protocol': protocol,
        'broadcastId': broadcastId,
      },
    );

    if (res.status != 200 || res.data == null) {
      throw Exception('Failed to obtain temporary publishing token from stream-auth.');
    }

    final map = Map<String, dynamic>.from(res.data as Map);
    return {
      'publishToken': map['publishToken'] as String,
      'streamPath': map['streamPath'] as String,
    };
  }

  Future<Broadcast> createBroadcastRecord({
    required String presenterId,
    required String presenterName,
    required String title,
    required String mode,
    required String streamPath,
  }) async {
    final client = SupabaseService.client;
    if (client == null) {
      throw Exception('Supabase is not configured.');
    }

    final data = await client
        .from('broadcasts')
        .insert({
          'presenter_id': presenterId,
          'presenter_name': presenterName,
          'title': title,
          'mode': mode,
          'status': 'starting',
          'stream_path': streamPath,
          'consent_confirmed': true,
        })
        .select()
        .single();

    return Broadcast.fromJson(data);
  }

  Future<void> markBroadcastLive(String broadcastId) async {
    final client = SupabaseService.client;
    if (client == null) return;
    await client
        .from('broadcasts')
        .update({'status': 'live'})
        .eq('id', broadcastId);
  }

  Future<void> endBroadcast(String broadcastId, int durationSeconds) async {
    final client = SupabaseService.client;
    if (client == null) return;
    await client
        .from('broadcasts')
        .update({
          'status': 'ended',
          'ended_at': DateTime.now().toUtc().toIso8601String(),
          'duration_seconds': durationSeconds,
        })
        .eq('id', broadcastId);
  }

  Future<List<Programme>> fetchProgrammes() async {
    final client = SupabaseService.client;
    if (client == null) return [];
    final rows = await client
        .from('programmes')
        .select()
        .order('start_time', ascending: true);
    return rows
        .map<Programme>((e) => Programme.fromJson({
              ...e,
              'presenter_name': e['broadcaster_name'],
              'scheduled_start': e['start_time'],
            }))
        .toList();
  }
}

final broadcastRepositoryProvider =
    Provider<BroadcastRepository>((ref) => BroadcastRepository());

final activeRadioBroadcastProvider = FutureProvider<Broadcast?>((ref) async {
  return ref.watch(broadcastRepositoryProvider).fetchActiveBroadcast();
});
