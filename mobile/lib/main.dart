import 'package:flutter/material.dart';
import 'unified_app_native.dart'
    if (dart.library.js_interop) 'unified_app_web.dart';

void main() => runApp(const FarmaceuticaApp());

class FarmaceuticaApp extends StatelessWidget {
  const FarmaceuticaApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        debugShowCheckedModeBanner: false,
        title: 'FarmaCare',
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF2563EB)),
          scaffoldBackgroundColor: const Color(0xFFF7FAFC),
        ),
        home: const Scaffold(body: SafeArea(child: UnifiedApp())),
      );
}
