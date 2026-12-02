import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../core/constants/app_constants.dart';
import '../../theme/app_theme.dart';

class DCLiveNavbar extends StatelessWidget implements PreferredSizeWidget {
  final String currentRoute;

  const DCLiveNavbar({super.key, required this.currentRoute});

  @override
  Size get preferredSize => const Size.fromHeight(68);

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width >= 900;

    return AppBar(
      backgroundColor: AppTheme.studioPanel,
      titleSpacing: 20,
      title: InkWell(
        onTap: () => context.go('/'),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                gradient: AppTheme.purpleGradient,
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(Icons.radio, color: Colors.white, size: 22),
            ),
            const SizedBox(width: 10),
            const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  AppConstants.appName,
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                ),
                Text(
                  AppConstants.tagline,
                  style: TextStyle(fontSize: 10, color: AppTheme.electricBlue),
                ),
              ],
            ),
          ],
        ),
      ),
      actions: isWide
          ? [
              _navLink(context, 'Home', '/'),
              _navLink(context, 'Radio', '/radio'),
              _navLink(context, 'Live TV', '/live-tv'),
              _navLink(context, 'Programmes', '/programmes'),
              _navLink(context, 'Studio', '/broadcaster'),
              _navLink(context, 'Meeting', '/meeting'),
              _navLink(context, 'Admin', '/admin'),
              const SizedBox(width: 8),
              Padding(
                padding: const EdgeInsets.only(right: 16),
                child: FilledButton(
                  onPressed: () => context.go('/login'),
                  style: FilledButton.styleFrom(
                    backgroundColor: AppTheme.purplePrimary,
                  ),
                  child: const Text('Login'),
                ),
              ),
            ]
          : [
              IconButton(
                icon: const Icon(Icons.login),
                onPressed: () => context.go('/login'),
              ),
            ],
    );
  }

  Widget _navLink(BuildContext context, String label, String route) {
    final active = currentRoute == route;
    return TextButton(
      onPressed: () => context.go(route),
      child: Text(
        label,
        style: TextStyle(
          color: active ? AppTheme.electricBlue : Colors.white70,
          fontWeight: active ? FontWeight.w700 : FontWeight.w500,
        ),
      ),
    );
  }
}
