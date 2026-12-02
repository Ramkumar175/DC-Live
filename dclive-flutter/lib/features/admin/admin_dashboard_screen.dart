import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../repositories/auth_repository.dart';
import '../../services/supabase_service.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../theme/app_theme.dart';

class AdminDashboardScreen extends ConsumerStatefulWidget {
  const AdminDashboardScreen({super.key});

  @override
  ConsumerState<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends ConsumerState<AdminDashboardScreen> {
  Map<String, int> _kpis = {
    'totalUsers': 0,
    'activeUsers': 0,
    'liveListeners': 0,
    'liveViewers': 0,
    'totalBroadcasts': 0,
    'totalHours': 0,
    'activeProgrammes': 0,
  };
  List<Map<String, dynamic>> _broadcastHistory = [];
  List<Map<String, dynamic>> _users = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    final client = SupabaseService.client;
    if (client == null) {
      setState(() => _loading = false);
      return;
    }

    try {
      final profiles = await client.from('profiles').select();
      final broadcasts = await client
          .from('broadcasts')
          .select()
          .order('started_at', ascending: false)
          .limit(50);
      final listeners = await client.from('listeners').select().eq('is_active', true);
      final programmes = await client.from('programmes').select().eq('status', 'upcoming');

      final totalSecs = broadcasts.fold<int>(
        0,
        (sum, b) => sum + ((b['duration_seconds'] as int?) ?? 0),
      );

      setState(() {
        _users = List<Map<String, dynamic>>.from(profiles);
        _broadcastHistory = List<Map<String, dynamic>>.from(broadcasts);
        _kpis = {
          'totalUsers': profiles.length,
          'activeUsers': profiles.where((u) => u['is_active'] == true).length,
          'liveListeners': listeners.where((l) => l['mode'] == 'radio').length,
          'liveViewers': listeners.where((l) => l['mode'] == 'tv').length,
          'totalBroadcasts': broadcasts.length,
          'totalHours': (totalSecs / 3600).round(),
          'activeProgrammes': programmes.length,
        };
        _loading = false;
      });
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final profile = ref.watch(authProfileProvider).valueOrNull;

    if (profile == null || !profile.role.isAdminLevel) {
      return const Scaffold(
        appBar: DCLiveNavbar(currentRoute: '/admin'),
        body: Center(
          child: Text('Admin, Super Admin, or Station Manager access required.'),
        ),
      );
    }

    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/admin'),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'DCLive Admin Dashboard',
                    style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 14,
                    runSpacing: 14,
                    children: [
                      _kpiCard('Total Users', '${_kpis['totalUsers']}'),
                      _kpiCard('Active Users', '${_kpis['activeUsers']}'),
                      _kpiCard('Live Listeners', '${_kpis['liveListeners']}'),
                      _kpiCard('Live Viewers', '${_kpis['liveViewers']}'),
                      _kpiCard('Total Broadcasts', '${_kpis['totalBroadcasts']}'),
                      _kpiCard('Broadcast Hours', '${_kpis['totalHours']}h'),
                      _kpiCard('Active Programmes', '${_kpis['activeProgrammes']}'),
                    ],
                  ),
                  const SizedBox(height: 24),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Users & Roles',
                              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                          const SizedBox(height: 10),
                          ..._users.take(20).map(
                                (u) => ListTile(
                                  title: Text('${u['display_name']} (${u['email']})'),
                                  trailing: Chip(label: Text('${u['role']}')),
                                ),
                              ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Broadcast History',
                              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                          const SizedBox(height: 10),
                          ..._broadcastHistory.take(20).map(
                                (b) => ListTile(
                                  title: Text('${b['title']}'),
                                  subtitle: Text(
                                      'Presenter: ${b['presenter_name']} • Path: ${b['stream_path']}'),
                                  trailing: Chip(label: Text('${b['status']}')),
                                ),
                              ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Widget _kpiCard(String label, String value) {
    return SizedBox(
      width: 170,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(color: Colors.white60, fontSize: 12)),
              const SizedBox(height: 8),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w900,
                  color: AppTheme.electricBlue,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
