class ChatMessage {
  final String id;
  final String channelSlug;
  final String senderName;
  final String message;
  final String? reaction;
  final DateTime createdAt;

  const ChatMessage({
    required this.id,
    required this.channelSlug,
    required this.senderName,
    required this.message,
    this.reaction,
    required this.createdAt,
  });

  factory ChatMessage.fromJson(Map<String, dynamic> json) {
    return ChatMessage(
      id: json['id'] as String,
      channelSlug: (json['channel_slug'] as String?) ?? 'tv-main',
      senderName: (json['sender_name'] as String?) ?? 'Listener',
      message: (json['message'] as String?) ?? '',
      reaction: json['reaction'] as String?,
      createdAt: DateTime.tryParse((json['created_at'] as String?) ?? '') ?? DateTime.now(),
    );
  }
}
