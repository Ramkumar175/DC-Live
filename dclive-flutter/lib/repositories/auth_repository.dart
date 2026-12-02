import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/user_profile.dart';
import '../services/supabase_service.dart';

class AuthRepository {
  SupabaseClient? get _client => SupabaseService.client;

  User? get currentUser => _client?.auth.currentUser;

  Future<UserProfile?> fetchProfile() async {
    final client = _client;
    final user = client?.auth.currentUser;
    if (client == null || user == null) return null;

    final data = await client
        .from('users')
        .select()
        .eq('uid', user.id)
        .maybeSingle();

    if (data == null) return null;
    return UserProfile.fromJson({
      ...data,
      'id': data['uid'],
    });
  }

  Future<void> signInWithEmail(String email, String password) async {
    final client = _client;
    if (client == null) {
      throw Exception('Supabase is not configured. Pass SUPABASE_URL and SUPABASE_ANON_KEY.');
    }
    await client.auth.signInWithPassword(email: email.trim(), password: password);
  }

  Future<void> registerWithEmail({
    required String email,
    required String password,
    required String displayName,
  }) async {
    final client = _client;
    if (client == null) {
      throw Exception('Supabase is not configured. Pass SUPABASE_URL and SUPABASE_ANON_KEY.');
    }
    final res = await client.auth.signUp(
      email: email.trim(),
      password: password,
      data: {'display_name': displayName.trim()},
    );
    if (res.user != null) {
      await client.from('users').upsert({
        'uid': res.user!.id,
        'email': email.trim().toLowerCase(),
        'display_name': displayName.trim(),
        'role': 'listener',
      });
    }
  }

  Future<void> signOut() async {
    await _client?.auth.signOut();
  }
}

final authRepositoryProvider = Provider<AuthRepository>((ref) => AuthRepository());

final authProfileProvider = FutureProvider<UserProfile?>((ref) async {
  return ref.watch(authRepositoryProvider).fetchProfile();
});
