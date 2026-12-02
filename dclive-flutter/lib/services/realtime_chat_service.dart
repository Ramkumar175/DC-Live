import '../models/chat_message.dart';
import 'supabase_service.dart';

class RealtimeChatService {
  Stream<List<ChatMessage>> watchChannelChat(String channelSlug) {
    final client = SupabaseService.client;
    if (client == null) {
      return const Stream.empty();
    }

    return client
        .from('chat_messages')
        .stream(primaryKey: ['id'])
        .eq('channel_slug', channelSlug)
        .order('created_at', ascending: true)
        .map((rows) => rows
            .where((r) => r['is_deleted'] != true)
            .map((r) => ChatMessage.fromJson(r))
            .toList());
  }

  Future<void> sendMessage({
    required String channelSlug,
    required String senderName,
    required String message,
    String? reaction,
  }) async {
    final client = SupabaseService.client;
    final user = client?.auth.currentUser;
    if (client == null || user == null) {
      throw Exception('Sign in to send live chat messages.');
    }

    await client.from('chat_messages').insert({
      'channel_slug': channelSlug,
      'user_id': user.id,
      'sender_name': senderName,
      'message': message.trim(),
      'reaction': reaction,
    });
  }
}
