package com.madtpedia.qrislistener

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * MADTPEDIA QRIS Static Notification Listener (Android Kotlin - Tanpa Pihak ke-3)
 *
 * Cara pakai di Android Studio:
 * 1. Buat Empty Activity project Android (Kotlin), tambahkan <uses-permission android:name="android.permission.INTERNET" />
 *    dan android:usesCleartextTraffic="true" di AndroidManifest.xml (agar bisa kirim ke IP lokal Wi-Fi/Hotspot).
 * 2. Daftarkan service ini di AndroidManifest.xml dengan permission BIND_NOTIFICATION_LISTENER_SERVICE
 *    dan intent-filter android.service.notification.NotificationListenerService.
 * 3. Ubah WEBHOOK_URL ke IP laptop kamu yang tampil saat menjalankan `node qris-listener/server.js`.
 * 4. Aktifkan "Notification Access" untuk aplikasi ini di Pengaturan Android.
 */
class QrisNotificationListener : NotificationListenerService() {

    companion object {
        // Ganti IP sesuai alamat Wi-Fi / Hotspot laptop saat presentasi
        private const val WEBHOOK_URL = "http://10.189.2.196:3002/webhook/qris"
        private const val WEBHOOK_SECRET = "MADTPEDIA-QRIS-2026"

        // Paket aplikasi penerima notifikasi QRIS (GoPay Merchant / GoBiz / DANA Bisnis / BCA / dll)
        private val ALLOWED_PACKAGES = setOf(
            "com.gojek.merchant",
            "com.gojek.gopaymerchant",
            "com.gojek.gobiz",
            "com.gojek.app",
            "id.dana",
            "com.bca",
            "id.co.bri.brimo",
            "id.bmri.livin"
        )
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val pkg = sbn?.packageName ?: return
        if (pkg !in ALLOWED_PACKAGES) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()

        val combined = listOf(title, bigText.ifBlank { text }).filter { it.isNotBlank() }.joinToString(" — ")
        if (combined.isBlank()) return

        // Hanya teruskan notifikasi yang mengandung indikator nominal uang masuk
        val lower = combined.lowercase()
        val looksLikePayment = lower.contains("rp") || lower.contains("idr") || lower.contains("qris") || lower.contains("diterima")
        if (!looksLikePayment) return

        sendToLocalListener(pkg, title, bigText.ifBlank { text })
    }

    private fun sendToLocalListener(pkg: String, title: String, text: String) {
        thread(start = true) {
            try {
                val url = URL(WEBHOOK_URL)
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 5000
                    readTimeout = 5000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    setRequestProperty("x-qris-secret", WEBHOOK_SECRET)
                }

                val payload = JSONObject().apply {
                    put("secret", WEBHOOK_SECRET)
                    put("app", pkg)
                    put("title", title)
                    put("text", text)
                }

                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(payload.toString())
                    writer.flush()
                }

                conn.responseCode
                conn.disconnect()
            } catch (_: Exception) {
                // Abaikan error jaringan sementara saat tidak terhubung ke Wi-Fi presentasi
            }
        }
    }
}
