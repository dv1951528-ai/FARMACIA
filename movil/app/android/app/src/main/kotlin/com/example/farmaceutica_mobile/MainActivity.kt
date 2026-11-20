package com.example.farmaceutica_mobile

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.net.Uri
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMessageCodec
import io.flutter.plugin.platform.PlatformView
import io.flutter.plugin.platform.PlatformViewFactory
import java.io.ByteArrayInputStream

class MainActivity : FlutterActivity() {
    private var pendingCsv: String? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        flutterEngine.platformViewsController.registry.registerViewFactory(
            "farmacare/unified",
            CareViewFactory(this, flutterEngine.dartExecutor.binaryMessenger)
        )
    }

    fun saveCsv(filename: String, content: String) {
        runOnUiThread {
            if (pendingCsv != null) return@runOnUiThread
            pendingCsv = content
            try {
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "text/csv"
                    putExtra(Intent.EXTRA_TITLE, if (filename == "historial-ejemplo.csv") filename else "historial.csv")
                }
                @Suppress("DEPRECATION")
                startActivityForResult(intent, 4101)
            } catch (_: Exception) {
                pendingCsv = null
                Toast.makeText(this, "No se pudo abrir el selector de archivos. Intenta de nuevo.", Toast.LENGTH_LONG).show()
            }
        }
    }

    @Deprecated("Activity result bridge for the system document picker")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != 4101) return
        val content = pendingCsv
        pendingCsv = null
        if (resultCode != Activity.RESULT_OK) return
        val uri = data?.data
        if (content == null || uri == null) {
            Toast.makeText(this, "No se pudo recuperar el archivo. Vuelve a exportarlo.", Toast.LENGTH_LONG).show()
            return
        }
        Thread {
            val message = try {
                val stream = contentResolver.openOutputStream(uri, "wt") ?: error("No output stream")
                stream.use { it.write(content.toByteArray(Charsets.UTF_8)) }
                "Historial guardado correctamente."
            } catch (_: Exception) {
                "No se pudo guardar el historial. Intenta de nuevo."
            }
            runOnUiThread { Toast.makeText(this, message, Toast.LENGTH_LONG).show() }
        }.start()
    }
}

private class CareViewFactory(
    private val activity: MainActivity,
    private val messenger: BinaryMessenger
) : PlatformViewFactory(StandardMessageCodec.INSTANCE) {
    override fun create(context: Context, viewId: Int, args: Any?): PlatformView =
        CareView(context, activity, messenger, viewId, args as? Map<*, *> ?: emptyMap<Any, Any>())
}

private class CareView(
    context: Context,
    activity: MainActivity,
    messenger: BinaryMessenger,
    id: Int,
    config: Map<*, *>
) : PlatformView {
    private val origin = "https://appassets.androidplatform.net"
    private val web = WebView(context)
    private val channel = MethodChannel(messenger, "farmacare/unified/$id")

    init {
        val debug = (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
        WebView.setWebContentsDebuggingEnabled(debug)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = if (debug) WebSettings.MIXED_CONTENT_ALWAYS_ALLOW else WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
            builtInZoomControls = false
        }
        web.webChromeClient = WebChromeClient()
        web.addJavascriptInterface(object {
            @JavascriptInterface
            fun saveCsv(filename: String, content: String) = activity.saveCsv(filename, content)
        }, "FarmaCareNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                // Only our bundled document may host the native export bridge.
                return !isLocal(request.url) || request.url.path != "/index.html"
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                if (!isLocal(request.url)) return null
                val path = request.url.path.orEmpty().removePrefix("/").ifEmpty { "index.html" }
                if (path.split('/').any { it == ".." || it.contains('\\') }) return missing()
                return try {
                    val mime = when (path.substringAfterLast('.')) {
                        "html" -> "text/html"
                        "js" -> "application/javascript"
                        "css" -> "text/css"
                        "svg" -> "image/svg+xml"
                        "png" -> "image/png"
                        "woff2" -> "font/woff2"
                        else -> "application/octet-stream"
                    }
                    WebResourceResponse(mime, "UTF-8", 200, "OK", mapOf(
                        "Content-Security-Policy" to "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src http: https:; img-src 'self' data:; frame-src 'none'; object-src 'none'; base-uri 'none'"
                    ), context.assets.open("flutter_assets/assets/site/$path"))
                } catch (_: Exception) { missing() }
            }
        }
        channel.setMethodCallHandler { call, result ->
            if (call.method != "back") { result.notImplemented(); return@setMethodCallHandler }
            web.evaluateJavascript("""
                (() => {
                  const dialog = document.querySelector('dialog[open]');
                  if (dialog) { dialog.dispatchEvent(new Event('cancel', {cancelable:true})); return true; }
                  const close = document.querySelector('.sidebar.open [aria-label="Cerrar menú"]');
                  if (close) { close.click(); return true; }
                  if (location.hash && location.hash !== '#dashboard') { location.hash = '#dashboard'; return true; }
                  return false;
                })()
            """.trimIndent()) { handled -> result.success(handled == "true") }
        }
        val address = Uri.parse("$origin/index.html").buildUpon()
            .appendQueryParameter("inventory", config["inventory"] as? String ?: "http://10.0.2.2:4001")
            .appendQueryParameter("adherence", config["adherence"] as? String ?: "http://10.0.2.2:4002")
            .build()
        web.loadUrl(address.toString())
    }

    private fun isLocal(uri: Uri) = uri.scheme == "https" && uri.host == "appassets.androidplatform.net" && uri.port == -1

    private fun missing() = WebResourceResponse("text/html", "UTF-8", 404, "Not Found", emptyMap(),
        ByteArrayInputStream("<html lang='es'><meta name='viewport' content='width=device-width'><h1>No se pudo abrir FarmaCare</h1><p>Vuelve a instalar la versión completa de la aplicación.</p></html>".toByteArray()))

    override fun getView(): View = web
    override fun dispose() {
        channel.setMethodCallHandler(null)
        web.removeJavascriptInterface("FarmaCareNative")
        web.stopLoading()
        web.destroy()
    }
}
