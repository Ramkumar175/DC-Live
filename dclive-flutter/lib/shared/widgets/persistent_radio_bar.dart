import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../theme/app_theme.dart';
import 'live_badge.dart';

class PersistentRadioBar extends StatelessWidget {
  final bool isOnAir;
  final bool isPlaying;
  final String programmeTitle;
  final String presenterName;
  final VoidCallback onTogglePlay;

  const PersistentRadioBar({
    super.key,
    required this.isOnAir,
    required this.isPlaying,
    required this.programmeTitle,
    required this.presenterName,
    required this.onTogglePlay,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      decoration: BoxDecoration(
        color: AppTheme.studioPanel,
        border: Border(
          top: BorderSide(color: Colors.white.withValues(alpha: 0.1)),
        ),
      ),
      child: SafeArea(
        top: false,
        child: Row(
          children: [
            LiveBadge(isLive: isOnAir, label: isOnAir ? 'ON AIR' : 'STANDBY'),
            const SizedBox(width: 12),
            Expanded(
              child: InkWell(
                onTap: () => context.go('/radio'),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      programmeTitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                    ),
                    Text(
                      presenterName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Colors.white60, fontSize: 11),
                    ),
                  ],
                ),
              ),
            ),
            IconButton.filled(
              onPressed: onTogglePlay,
              style: IconButton.styleFrom(backgroundColor: AppTheme.purplePrimary),
              icon: Icon(isPlaying ? Icons.pause : Icons.play_arrow),
            ),
          ],
        ),
      ),
    );
  }
}
