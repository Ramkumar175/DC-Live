import 'package:flutter/material.dart';

class AppTheme {
  static const Color navyBg = Color(0xFF060A18);
  static const Color studioPanel = Color(0xFF0B0F1E);
  static const Color studioCard = Color(0xFF12182D);
  static const Color purplePrimary = Color(0xFF7C3AED);
  static const Color purpleAccent = Color(0xFF4F46E5);
  static const Color liveRed = Color(0xFFEF4444);
  static const Color electricBlue = Color(0xFF38BDF8);

  static const LinearGradient purpleGradient = LinearGradient(
    colors: [purplePrimary, purpleAccent],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static ThemeData darkTheme() {
    final base = ThemeData.dark(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: navyBg,
      colorScheme: const ColorScheme.dark(
        primary: purplePrimary,
        secondary: electricBlue,
        surface: studioPanel,
        error: liveRed,
        onPrimary: Colors.white,
        onSurface: Colors.white,
      ),
      cardTheme: CardThemeData(
        color: studioCard,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: Colors.white.withValues(alpha: 0.08)),
        ),
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: studioPanel,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: navyBg,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.12)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.12)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: purplePrimary, width: 1.5),
        ),
      ),
    );
  }
}
