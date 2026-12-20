package com.vicentebrenner.myfinance

import android.content.Intent
import com.google.androidbrowserhelper.trusted.LauncherActivity
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "myfinance/site")
            .setMethodCallHandler { call, result ->
                if (call.method != "open") return@setMethodCallHandler result.notImplemented()
                // Sem NEW_TASK a LauncherActivity se reabre e a segunda fecha o app.
                startActivity(
                    Intent(this, LauncherActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
                result.success(null)
                // Voltar no site fecha o app, em vez de cair nesta tela.
                finish()
            }
    }
}
