class Programme {
  final String id;
  final String title;
  final String description;
  final String presenterName;
  final String category;
  final DateTime scheduledStart;
  final int durationMinutes;
  final String status;

  const Programme({
    required this.id,
    required this.title,
    required this.description,
    required this.presenterName,
    required this.category,
    required this.scheduledStart,
    required this.durationMinutes,
    required this.status,
  });

  factory Programme.fromJson(Map<String, dynamic> json) {
    return Programme(
      id: json['id'] as String,
      title: (json['title'] as String?) ?? '',
      description: (json['description'] as String?) ?? '',
      presenterName: (json['presenter_name'] as String?) ?? 'DCLive Host',
      category: (json['category'] as String?) ?? 'Live Talk',
      scheduledStart:
          DateTime.tryParse((json['scheduled_start'] as String?) ?? '') ?? DateTime.now(),
      durationMinutes: (json['duration_minutes'] as int?) ?? 60,
      status: (json['status'] as String?) ?? 'upcoming',
    );
  }
}
