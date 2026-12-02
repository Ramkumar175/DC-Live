class EnvConfig {
  static const String supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const String supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');
  static const String mediaMtxWebRtcUrl = String.fromEnvironment(
    'MEDIAMTX_WEBRTC_URL',
    defaultValue: 'http://localhost:8889',
  );
  static const String mediaMtxHlsUrl = String.fromEnvironment(
    'MEDIAMTX_HLS_URL',
    defaultValue: 'http://localhost:8888',
  );
  static const String liveKitUrl = String.fromEnvironment(
    'LIVEKIT_URL',
    defaultValue: 'ws://localhost:7880',
  );

  static bool get isSupabaseConfigured =>
      supabaseUrl.isNotEmpty && supabaseAnonKey.isNotEmpty;
}
