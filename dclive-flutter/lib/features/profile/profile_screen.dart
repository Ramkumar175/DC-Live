import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../repositories/auth_repository.dart';
import '../../shared/widgets/dclive_navbar.dart';
import '../../theme/app_theme.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = ref.watch(authProfileProvider).valueOrNull;

    return Scaffold(
      appBar: const DCLiveNavbar(currentRoute: '/profile'),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: Card(
            margin: const EdgeInsets.all(24),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: profile == null
                  ? Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text('Not signed in'),
                        const SizedBox(height: 12),
                        FilledButton(
                          onPressed: () => context.go('/login'),
                          child: const Text('Login'),
                        ),
                      ],
                    )
                  : Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const CircleAvatar(
                          radius: 32,
                          backgroundColor: AppTheme.purplePrimary,
                          child: Icon(Icons.person, color: Colors.white, size: 32),
                        ),
                        const SizedBox(height: 12),
                        Text(profile.displayName,
                            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                        Text(profile.email, style: const TextStyle(color: Colors.white60)),
                        const SizedBox(height: 8),
                        Chip(label: Text(profile.role.label)),
                        const SizedBox(height: 20),
                        OutlinedButton(
                          onPressed: () async {
                            await ref.read(authRepositoryProvider).signOut();
                            ref.invalidate(authProfileProvider);
                            if (context.mounted) context.go('/');
                          },
                          child: const Text('Sign Out'),
                        ),
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}
