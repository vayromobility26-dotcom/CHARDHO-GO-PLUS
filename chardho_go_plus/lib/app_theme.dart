import 'package:flutter/material.dart';

class AppTheme {
  static const ink = Color(0xFF0B1431);
  static const leaf = Color(0xFF1F9D6B);
  static const marigold = Color(0xFFFFB30F);
  static const muted = Color(0xFF727C93);
  static const canvas = Color(0xFFF6F7FA);

  static ThemeData get light {
    final colors = ColorScheme.fromSeed(
      seedColor: leaf,
      primary: leaf,
      secondary: marigold,
      surface: Colors.white,
      error: const Color(0xFFB12C3C),
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: colors,
      scaffoldBackgroundColor: canvas,
      fontFamily: 'Roboto',
      textTheme: const TextTheme(
        headlineLarge: TextStyle(
          color: ink,
          fontSize: 36,
          fontWeight: FontWeight.w800,
          height: 1.05,
          letterSpacing: -1,
        ),
        headlineMedium: TextStyle(
          color: ink,
          fontSize: 27,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.5,
        ),
        titleLarge: TextStyle(
          color: ink,
          fontSize: 19,
          fontWeight: FontWeight.w700,
        ),
        bodyMedium: TextStyle(color: ink, fontSize: 14, height: 1.45),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 15,
          vertical: 15,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFFDFE4ED)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFFDFE4ED)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: leaf, width: 1.5),
        ),
      ),
    );
  }
}
