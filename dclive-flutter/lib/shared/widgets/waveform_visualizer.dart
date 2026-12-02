import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../theme/app_theme.dart';

class WaveformVisualizer extends StatefulWidget {
  final bool isAnimating;
  final int barCount;
  final double height;

  const WaveformVisualizer({
    super.key,
    required this.isAnimating,
    this.barCount = 24,
    this.height = 44,
  });

  @override
  State<WaveformVisualizer> createState() => _WaveformVisualizerState();
}

class _WaveformVisualizerState extends State<WaveformVisualizer>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: widget.height,
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          return Row(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: List.generate(widget.barCount, (i) {
              final phase = (_controller.value * 2 * math.pi) + (i * 0.45);
              final factor = widget.isAnimating
                  ? 0.25 + 0.75 * ((math.sin(phase) + 1) / 2)
                  : 0.15;
              return Container(
                width: 4,
                height: widget.height * factor,
                margin: const EdgeInsets.symmetric(horizontal: 2),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(4),
                  gradient: const LinearGradient(
                    colors: [AppTheme.purplePrimary, AppTheme.electricBlue],
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                  ),
                ),
              );
            }),
          );
        },
      ),
    );
  }
}
