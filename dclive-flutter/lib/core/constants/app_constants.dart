class AppConstants {
  static const String appName = 'DCLive';
  static const String tagline = 'We Care ... We Share .. & We are on Air..';
  static const String heroTitle =
      'Welcome to DCLive – Your Online Radio & Live Broadcasting Station';

  // MediaMTX Stream Paths
  static const String radioMainPath = '/radio/main';
  static const String radioSecondaryPath = '/radio/secondary';
  static const String tvMainPath = '/tv/main';
  static const String meetingLivePath = '/meeting/live';
}

enum UserRole {
  superAdmin('super_admin', 'Super Admin'),
  admin('admin', 'Admin'),
  stationManager('station_manager', 'Station Manager'),
  broadcaster('broadcaster', 'Broadcaster'),
  presenter('presenter', 'Presenter'),
  moderator('moderator', 'Moderator'),
  registeredUser('registered_user', 'Registered User'),
  guestListener('guest_listener', 'Guest Listener');

  final String dbValue;
  final String label;
  const UserRole(this.dbValue, this.label);

  static UserRole fromDb(String? value) {
    return UserRole.values.firstWhere(
      (r) => r.dbValue == value,
      orElse: () => UserRole.guestListener,
    );
  }

  bool get canBroadcast =>
      this == superAdmin ||
      this == admin ||
      this == stationManager ||
      this == broadcaster ||
      this == presenter;

  bool get isAdminLevel =>
      this == superAdmin || this == admin || this == stationManager;
}
