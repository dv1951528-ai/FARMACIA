{{flutter_js}}
{{flutter_build_config}}

// The preview must also open when Google's renderer CDN is unavailable.
_flutter.loader.load({ config: { canvasKitBaseUrl: 'canvaskit/' } });
