package ht.hotel.sgh_mobile

import android.app.Activity
import android.content.Intent
import java.io.IOException
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private var pendingCsvResult: MethodChannel.Result? = null
    private var pendingCsvBytes: ByteArray? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            CSV_EXPORT_CHANNEL,
        ).setMethodCallHandler { call, result ->
            if (call.method != "saveCsv") {
                result.notImplemented()
                return@setMethodCallHandler
            }
            if (pendingCsvResult != null) {
                result.error("EXPORT_IN_PROGRESS", "An export is already in progress.", null)
                return@setMethodCallHandler
            }

            val csv = call.argument<String>("csv")
            val fileName = call.argument<String>("fileName")
            if (csv == null || fileName.isNullOrBlank()) {
                result.error("INVALID_EXPORT", "CSV content and file name are required.", null)
                return@setMethodCallHandler
            }

            pendingCsvResult = result
            pendingCsvBytes = csv.toByteArray(Charsets.UTF_8)
            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "text/csv"
                putExtra(Intent.EXTRA_TITLE, fileName)
            }
            try {
                startActivityForResult(intent, CSV_EXPORT_REQUEST)
            } catch (error: Exception) {
                pendingCsvResult = null
                pendingCsvBytes = null
                result.error("EXPORT_UNAVAILABLE", error.message, null)
            }
        }
    }

    @Deprecated("Deprecated in Android SDK; retained for FlutterActivity result routing.")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != CSV_EXPORT_REQUEST) return

        val result = pendingCsvResult ?: return
        val csvBytes = pendingCsvBytes
        pendingCsvResult = null
        pendingCsvBytes = null

        if (resultCode != Activity.RESULT_OK || data?.data == null) {
            result.success(false)
            return
        }
        if (csvBytes == null) {
            result.error("EXPORT_STATE_LOST", "CSV content is no longer available.", null)
            return
        }

        try {
            val output = contentResolver.openOutputStream(data.data!!, "wt")
                ?: throw IOException("Could not open the selected file.")
            output.use {
                it.write(csvBytes)
                it.flush()
            }
            result.success(true)
        } catch (error: Exception) {
            result.error("CSV_WRITE_FAILED", error.message ?: "Could not write CSV.", null)
        }
    }

    companion object {
        private const val CSV_EXPORT_CHANNEL = "ht.hotel.sgh_mobile/csv_export"
        private const val CSV_EXPORT_REQUEST = 9411
    }
}
