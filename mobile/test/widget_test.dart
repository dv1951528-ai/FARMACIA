import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:farmaceutica_mobile/main.dart';
import 'package:farmaceutica_mobile/config.dart';

void main() {
  testWidgets('Android opens the complete bundled app with both API endpoints', (tester) async {
    final calls = <MethodCall>[];
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform_views, (call) async {
      calls.add(call);
      return 0;
    });
    addTearDown(() => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform_views, null));
    await tester.pumpWidget(const FarmaceuticaApp());
    await tester.pumpAndSettle();
    final view = tester.widget<AndroidView>(find.byType(AndroidView));
    expect(view.viewType, 'farmacare/unified');
    expect(view.creationParams, {
      'inventory': ApiConfig.inventoryBaseUrl,
      'adherence': ApiConfig.adherenceBaseUrl,
    });
    expect(calls.any((call) => call.method == 'create'), isTrue);
  });

  testWidgets('Back is handled by the unified app before closing Android', (tester) async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform_views, (_) async => 0);
    await tester.pumpWidget(const FarmaceuticaApp());
    await tester.pumpAndSettle();
    final view = tester.widget<AndroidView>(find.byType(AndroidView));
    view.onPlatformViewCreated!(42);
    var handled = false;
    const channel = MethodChannel('farmacare/unified/42');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'back');
      handled = true;
      return true;
    });
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(handled, isTrue);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null);
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform_views, null);
  });
}
