import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'config.dart';

class UnifiedApp extends StatefulWidget {
  const UnifiedApp({super.key});

  @override
  State<UnifiedApp> createState() => _UnifiedAppState();
}

class _UnifiedAppState extends State<UnifiedApp> {
  MethodChannel? channel;

  Future<void> back() async {
    if (channel == null) return;
    final handled = await channel!.invokeMethod<bool>('back') ?? false;
    if (!handled && mounted) await SystemNavigator.pop();
  }

  @override
  Widget build(BuildContext context) {
    if (defaultTargetPlatform != TargetPlatform.android) {
      return const Center(child: Text('Abre FarmaCare en Android o en el navegador.'));
    }
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop) back();
      },
      child: AndroidView(
        viewType: 'farmacare/unified',
        creationParamsCodec: const StandardMessageCodec(),
        creationParams: const {
          'inventory': ApiConfig.inventoryBaseUrl,
          'adherence': ApiConfig.adherenceBaseUrl,
        },
        onPlatformViewCreated: (id) {
          channel = MethodChannel('farmacare/unified/$id');
        },
      ),
    );
  }
}
