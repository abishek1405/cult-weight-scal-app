package com.smartscale.files

import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

/**
 * Writes a text document (the CSV export) somewhere the user can actually find it.
 *
 * Android 10 (API 29) and newer: inserted into the public Downloads collection
 * through MediaStore, which needs no storage permission at all.
 *
 * Android 9 and older: written to the app's own external files directory,
 * which is also permission-free. Writing to the shared Downloads folder on
 * those releases would require WRITE_EXTERNAL_STORAGE, and asking for broad
 * storage access just to save one CSV is not a trade worth making.
 */
class SmartScaleFilesModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = NAME

  @ReactMethod
  fun saveToDownloads(fileName: String, mimeType: String, content: String, promise: Promise) {
    try {
      val safeName = sanitise(fileName)
      val location =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          writeViaMediaStore(safeName, mimeType, content)
        } else {
          writeToAppExternalFiles(safeName, content)
        }
      promise.resolve(location)
    } catch (e: Exception) {
      promise.reject(ERROR_WRITE_FAILED, e.message ?: "Could not write the file", e)
    }
  }

  private fun writeViaMediaStore(fileName: String, mimeType: String, content: String): String {
    val resolver = reactApplicationContext.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
      put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
      put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }

    val collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI
    val uri = resolver.insert(collection, values)
      ?: throw IllegalStateException("MediaStore refused to create $fileName")

    try {
      resolver.openOutputStream(uri)?.use { stream ->
        stream.write(content.toByteArray(Charsets.UTF_8))
        stream.flush()
      } ?: throw IllegalStateException("Could not open an output stream for $fileName")
    } catch (e: Exception) {
      // Do not leave a half-written pending entry behind.
      runCatching { resolver.delete(uri, null, null) }
      throw e
    }

    values.clear()
    values.put(MediaStore.MediaColumns.IS_PENDING, 0)
    resolver.update(uri, values, null, null)

    return "Downloads/$fileName"
  }

  private fun writeToAppExternalFiles(fileName: String, content: String): String {
    val dir = reactApplicationContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
      ?: reactApplicationContext.filesDir
    if (!dir.exists() && !dir.mkdirs()) {
      throw IllegalStateException("Could not create ${dir.absolutePath}")
    }
    val file = File(dir, fileName)
    file.writeText(content, Charsets.UTF_8)
    return file.absolutePath
  }

  /** Strip anything that could escape the target directory or upset MediaStore. */
  private fun sanitise(fileName: String): String {
    val cleaned = fileName
      .replace(Regex("[\\\\/:*?\"<>|]"), "-")
      .replace("..", "-")
      .trim()
    return if (cleaned.isEmpty()) "smartscale-export.csv" else cleaned
  }

  companion object {
    const val NAME = "SmartScaleFiles"
    private const val ERROR_WRITE_FAILED = "E_WRITE_FAILED"
  }
}
