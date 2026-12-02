import 'package:flutter_test/flutter_test.dart';
import 'package:dclive/core/constants/app_constants.dart';
import 'package:dclive/models/broadcast.dart';
import 'package:dclive/models/user_profile.dart';

void main() {
  group('UserRole & Models', () {
    test('UserRole permissions map accurately', () {
      expect(UserRole.fromDb('super_admin').isAdminLevel, isTrue);
      expect(UserRole.fromDb('broadcaster').canBroadcast, isTrue);
      expect(UserRole.fromDb('guest_listener').canBroadcast, isFalse);
      expect(UserRole.fromDb('unknown').dbValue, 'guest_listener');
    });

    test('Broadcast.fromJson parses live status', () {
      final b = Broadcast.fromJson({
        'id': 'b-1',
        'presenter_id': 'u-1',
        'presenter_name': 'DC Live',
        'title': 'Morning Show',
        'mode': 'audio_only',
        'status': 'live',
        'stream_path': '/radio/main',
        'started_at': '2026-11-30T10:00:00Z',
        'duration_seconds': 120,
        'peak_listeners': 42,
        'peak_viewers': 0,
      });

      expect(b.isLive, isTrue);
      expect(b.streamPath, '/radio/main');
      expect(b.peakListeners, 42);
    });

    test('UserProfile.fromJson maps role', () {
      final p = UserProfile.fromJson({
        'id': 'u-1',
        'email': 'host@dclive.in',
        'display_name': 'DCLive Host',
        'role': 'presenter',
      });
      expect(p.role, UserRole.presenter);
      expect(p.role.canBroadcast, isTrue);
    });
  });
}
