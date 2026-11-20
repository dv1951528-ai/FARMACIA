import 'dart:js_interop';
import 'package:flutter/widgets.dart';
import 'config.dart';

@JS()
extension type _Frame(JSObject _) implements JSObject {
  external set src(String value);
  external void setAttribute(String name, String value);
}

class UnifiedApp extends StatelessWidget {
  const UnifiedApp({super.key});

  @override
  Widget build(BuildContext context) => HtmlElementView.fromTagName(
        tagName: 'iframe',
        onElementCreated: (element) {
          final frame = _Frame(element as JSObject);
          frame.setAttribute('title', 'FarmaCare · Todas las opciones');
          frame.setAttribute('style', 'width:100%;height:100%;border:0;display:block');
          frame.src = Uri(
            path: 'assets/assets/site/index.html',
            queryParameters: const {
              'inventory': ApiConfig.inventoryBaseUrl,
              'adherence': ApiConfig.adherenceBaseUrl,
            },
          ).toString();
        },
      );
}
