import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/constants/app_constants.dart';
import '../../repositories/broadcast_repository.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../shared/widgets/live_badge.dart';
import '../../shared/widgets/waveform_visualizer.dart';
import '../../theme/app_theme.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final activeBroadcastAsync = ref.watch(activeRadioBroadcastProvider);

    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/'),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1120),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Hero Banner
                Container(
                  padding: const EdgeInsets.all(28),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(24),
                    gradient: const LinearGradient(
                      colors: [AppTheme.studioPanel, Color(0xFF1E1344)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
                  ),
                  child: activeBroadcastAsync.when(
                    data: (broadcast) {
                      final isLive = broadcast?.isLive ?? false;
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              LiveBadge(isLive: isLive),
                              Text(
                                '${broadcast?.peakListeners ?? 0} live listeners',
                                style: const TextStyle(color: AppTheme.electricBlue, fontSize: 13),
                              ),
                            ],
                          ),
                          const SizedBox(height: 18),
                          const Text(
                            AppConstants.heroTitle,
                            style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900),
                          ),
                          const SizedBox(height: 8),
                          const Text(
                            AppConstants.tagline,
                            style: TextStyle(color: Colors.white70, fontSize: 14),
                          ),
                          const SizedBox(height: 20),
                          Text(
                            isLive
                                ? 'Now Playing: ${broadcast!.title} • Presenter: ${broadcast.presenterName}'
                                : 'Station Standby – Check upcoming programmes or tune in when we go on air.',
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 18),
                          WaveformVisualizer(isAnimating: isLive),
                          const SizedBox(height: 20),
                          Wrap(
                            spacing: 12,
                            runSpacing: 12,
                            children: [
                              FilledButton.icon(
                                onPressed: () => context.go('/radio'),
                                icon: const Icon(Icons.radio),
                                label: const Text('Listen Live'),
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppTheme.purplePrimary,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 24,
                                    vertical: 16,
                                  ),
                                ),
                              ),
                              OutlinedButton.icon(
                                onPressed: () => context.go('/live-tv'),
                                icon: const Icon(Icons.live_tv),
                                label: const Text('Watch Live'),
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: Colors.white,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 24,
                                    vertical: 16,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      );
                    },
                    loading: () => const Padding(
                      padding: EdgeInsets.all(32),
                      child: Center(child: CircularProgressIndicator()),
                    ),
                    error: (e, _) => Text('Error loading station status: $e'),
                  ),
                ),
                const SizedBox(height: 24),
                // Quick Navigation Cards
                Wrap(
                  spacing: 16,
                  runSpacing: 16,
                  children: [
                    _quickCard(context, 'Online Radio', 'Live low-latency audio stream', Icons.headphones, '/radio'),
                    _quickCard(context, 'Live TV', 'WebRTC & HLS video channel', Icons.tv, '/live-tv'),
                    _quickCard(context, 'Broadcaster Studio', 'Go live with mic, camera, or tab audio', Icons.mic, '/broadcaster'),
                    _quickCard(context, 'Meeting Room', 'LiveKit studio & Google Meet relay', Icons.groups, '/meeting'),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _quickCard(
    BuildContext context,
    String title,
    String subtitle,
    IconData icon,
    String route,
  ) {
    return SizedBox(
      width: 260,
      child: Card(
        child: InkWell(
          onTap: () => context.go(route),
          borderRadius: BorderRadius.circular(18),
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(icon, color: AppTheme.electricBlue, size: 28),
                const SizedBox(height: 12),
                Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                const SizedBox(height: 4),
                Text(subtitle, style: const TextStyle(color: Colors.white60, fontSize: 12)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
