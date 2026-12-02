import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../repositories/broadcast_repository.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../theme/app_theme.dart';

class ProgrammesScreen extends ConsumerWidget {
  const ProgrammesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final repo = ref.watch(broadcastRepositoryProvider);

    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/programmes'),
      body: FutureBuilder(
        future: repo.fetchProgrammes(),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          final programmes = snapshot.data ?? [];
          if (programmes.isEmpty) {
            return const Center(
              child: Text('No programmes scheduled yet.', style: TextStyle(color: Colors.white60)),
            );
          }
          return ListView.builder(
            padding: const EdgeInsets.all(24),
            itemCount: programmes.length,
            itemBuilder: (context, i) {
              final p = programmes[i];
              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                child: ListTile(
                  leading: const Icon(Icons.calendar_today, color: AppTheme.electricBlue),
                  title: Text(p.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                    '${p.presenterName} • ${DateFormat.yMMMd().add_jm().format(p.scheduledStart.toLocal())} (${p.durationMinutes}m)',
                  ),
                  trailing: Chip(label: Text(p.status.toUpperCase())),
                ),
              );
            },
          );
        },
      ),
    );
  }
}
