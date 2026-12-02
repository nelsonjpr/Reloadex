package com.reloadex.pokedex;

import android.app.Activity;
import android.app.DownloadManager;
import android.database.Cursor;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Actualizaciones de Reloadex sin volver a descargar el APK completo.
 *
 * - Los archivos web (dist/) se sirven desde una copia local que se parchea
 *   con un ZIP que contiene SOLO los archivos cambiados desde la versión base.
 * - El APK completo sigue disponible para cambios nativos.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private static final String PREFS = "reloadex_updater";
    private static final String KEY_WEB_VERSION = "webVersionCode";
    private static final String KEY_BASE_APK_VERSION = "baseApkVersionCode";
    private static final String KEY_APK_DOWNLOAD_ID = "apkDownloadId";
    private static final String KEY_APK_DOWNLOAD_NAME = "apkDownloadName";
    private static final String KEY_APK_DOWNLOAD_SIZE = "apkDownloadSize";
    private static final String KEY_APK_DOWNLOAD_SHA = "apkDownloadSha256";
    private static final String KEY_APK_DOWNLOAD_VERSION = "apkDownloadVersionCode";
    private static final String KEY_APK_DOWNLOAD_URL = "apkDownloadUrl";
    private static final String KEY_APK_RETRY_COUNT = "apkDownloadRetryCount";
    private static final String KEY_APK_RETRY_AFTER = "apkDownloadRetryAfter";
    private static final int MAX_APK_RETRIES = 8;

    // Mismo nombre que usa el plugin WebView de Capacitor para persistir la ruta.
    private static final String CAP_PREFS = "CapWebViewSettings";
    private static final String CAP_SERVER_PATH = "serverBasePath";
    private static final String PROGRESS_EVENT = "updateProgress";

    // Capacitor inyecta estos archivos en assets/public; no vienen en dist/.
    private static final Set<String> CAP_RUNTIME_FILES = new HashSet<>(Arrays.asList(
        "cordova.js", "cordova_plugins.js", "capacitor.js", "native-bridge.js"
    ));

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile long lastProgressAt;

    private interface ProgressReporter {
        void report(long downloaded, long total);
    }

    @Override
    public void load() {
        super.load();
        try {
            normalizeForApkVersion();
        } catch (Exception ignored) {
            // Si falla la limpieza, se reintenta al pedir getInfo().
        }
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    /** Estado local: versión del APK, versión web aplicada y permiso de instalación. */
    @PluginMethod
    public void getInfo(PluginCall call) {
        try {
            normalizeForApkVersion();
        } catch (Exception ignored) {
            // noop
        }
        JSObject ret = new JSObject();
        ret.put("versionCode", apkVersionCode());
        ret.put("versionName", apkVersionName());
        ret.put("webVersionCode", prefs().getLong(KEY_WEB_VERSION, apkVersionCode()));
        ret.put("webRoot", webRoot().getAbsolutePath());
        ret.put("canInstallApps", canInstallApps());
        ret.put("androidApi", Build.VERSION.SDK_INT);
        ret.put("manufacturer", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER);
        ret.put("model", Build.MODEL == null ? "" : Build.MODEL);
        call.resolve(ret);
    }

    /**
     * Descarga el ZIP de cambios, lo aplica sobre una copia de la web actual y
     * redirige el WebView a esa copia. Si algo falla, la copia anterior sigue intacta.
     */
    @PluginMethod
    public void applyWebUpdate(PluginCall call) {
        String zipUrl = call.getString("zipUrl");
        String manifestJson = call.getString("manifestJson");
        if (zipUrl == null || manifestJson == null) {
            call.reject("Faltan zipUrl o manifestJson");
            return;
        }

        executor.execute(() -> {
            try {
                JSONObject manifest = new JSONObject(manifestJson);
                long newVersion = manifest.optLong("versionCode", -1);
                if (newVersion < 0) throw new IOException("Manifest sin versionCode");

                JSONArray files = manifest.getJSONArray("files");
                Map<String, String> wanted = new HashMap<>();
                for (int i = 0; i < files.length(); i++) {
                    JSONObject f = files.getJSONObject(i);
                    String path = f.getString("path");
                    if (path.startsWith("/") || path.contains("..") || path.contains("\\")) {
                        throw new IOException("Ruta de actualización no válida: " + path);
                    }
                    wanted.put(path, f.getString("sha256").toLowerCase());
                }

                File mirror = webRoot();
                ensureBaseline(mirror);

                File staging = new File(filesDir(), "web-new");
                deleteRecursively(staging);
                copyRecursively(mirror, staging);

                File zip = new File(cacheDir(), "web-delta-" + newVersion + ".zip");
                lastProgressAt = 0;
                downloadToFile(zipUrl, zip, this::notifyProgress);
                unzip(zip, staging);

                prune(staging, staging, wanted);
                verifyHashes(staging, wanted);
                swap(mirror, staging);

                prefs().edit().putLong(KEY_WEB_VERSION, newVersion).apply();
                persistServerPath(mirror);
                getBridge().setServerBasePath(mirror.getAbsolutePath());

                JSObject ret = new JSObject();
                ret.put("versionCode", newVersion);
                ret.put("files", wanted.size());
                call.resolve(ret);
            } catch (Exception e) {
                String msg = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                call.reject("No se pudo actualizar: " + msg);
            }
        });
    }

    /** Encola el APK en Android DownloadManager: continúa con la app cerrada. */
    @PluginMethod
    public void startApkDownload(PluginCall call) {
        String url = call.getString("url");
        String fileName = call.getString("fileName");
        if (url == null) {
            call.reject("Falta la URL del APK");
            return;
        }
        try {
            DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            if (manager == null) throw new IOException("DownloadManager de Android no disponible");
            String requestedName = fileName == null ? "reloadex-update.apk" : new File(fileName).getName();
            if (!requestedName.toLowerCase().endsWith(".apk")) requestedName += ".apk";
            long expectedSize = call.getData().optLong("expectedSize", 0L);
            long targetVersion = call.getData().optLong("targetVersion", 0L);
            String sha = call.getData().optString("sha256", "");
            long oldId = prefs().getLong(KEY_APK_DOWNLOAD_ID, -1L);
            String previousName = prefs().getString(KEY_APK_DOWNLOAD_NAME, "");
            String previousUrl = prefs().getString(KEY_APK_DOWNLOAD_URL, "");
            long previousTarget = prefs().getLong(KEY_APK_DOWNLOAD_VERSION, 0L);

            // Reutiliza el trabajo o APK ya descargado para este mismo release.
            // Repetir el toque o reabrir la app no debe reiniciar los megas.
            if (oldId >= 0 && url.equals(previousUrl) && targetVersion == previousTarget) {
                JSObject previous = apkDownloadStatus(oldId);
                String previousStatus = previous.optString("status", "missing");
                File previousApk = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), previousName);
                boolean completeFileReady = previousApk.isFile()
                    && previousApk.length() >= 4
                    && (expectedSize <= 0 || previousApk.length() == expectedSize);
                if ("pending".equals(previousStatus) || "running".equals(previousStatus)
                    || "paused".equals(previousStatus) || "retrying".equals(previousStatus)
                    || ("complete".equals(previousStatus) && completeFileReady)) {
                    call.resolve(previous);
                    return;
                }
            }

            String safeName = requestedName.substring(0, requestedName.length() - 4)
                + "-" + targetVersion + "-" + System.currentTimeMillis() + ".apk";
            if (oldId >= 0) manager.remove(oldId);
            if (!previousName.isEmpty()) {
                File oldApk = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), previousName);
                if (oldApk.exists()) oldApk.delete();
            }
            long id = enqueueApkDownload(manager, url, safeName);
            prefs().edit()
                .putLong(KEY_APK_DOWNLOAD_ID, id)
                .putString(KEY_APK_DOWNLOAD_NAME, safeName)
                .putLong(KEY_APK_DOWNLOAD_SIZE, expectedSize)
                .putString(KEY_APK_DOWNLOAD_SHA, sha == null ? "" : sha.replaceFirst("(?i)^sha256:", "").toLowerCase())
                .putLong(KEY_APK_DOWNLOAD_VERSION, targetVersion)
                .putString(KEY_APK_DOWNLOAD_URL, url)
                .putInt(KEY_APK_RETRY_COUNT, 0)
                .putLong(KEY_APK_RETRY_AFTER, 0L)
                .apply();
            JSObject ret = apkDownloadStatus(id);
            call.resolve(ret);
        } catch (Exception e) {
            String msg = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            call.reject("No se pudo iniciar la descarga del APK: " + msg);
        }
    }

    /** Consulta un trabajo persistente incluso después de cerrar y abrir la app. */
    @PluginMethod
    public void getApkDownloadStatus(PluginCall call) {
        discardInstalledApkDownload();
        long id = call.getData().optLong("downloadId", prefs().getLong(KEY_APK_DOWNLOAD_ID, -1L));
        call.resolve(apkDownloadStatus(id));
    }

    /** Limpia el APK y el estado persistido una vez que esa versión ya se instaló. */
    private void discardInstalledApkDownload() {
        SharedPreferences preferences = prefs();
        long targetVersion = preferences.getLong(KEY_APK_DOWNLOAD_VERSION, 0L);
        if (targetVersion <= 0 || targetVersion > apkVersionCode()) return;
        long downloadId = preferences.getLong(KEY_APK_DOWNLOAD_ID, -1L);
        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager != null && downloadId >= 0) manager.remove(downloadId);
        String fileName = preferences.getString(KEY_APK_DOWNLOAD_NAME, "");
        File downloadDir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (downloadDir != null && !fileName.isEmpty()) {
            File downloadedApk = new File(downloadDir, new File(fileName).getName());
            if (downloadedApk.isFile()) downloadedApk.delete();
        }
        preferences.edit()
            .remove(KEY_APK_DOWNLOAD_ID)
            .remove(KEY_APK_DOWNLOAD_NAME)
            .remove(KEY_APK_DOWNLOAD_SIZE)
            .remove(KEY_APK_DOWNLOAD_SHA)
            .remove(KEY_APK_DOWNLOAD_VERSION)
            .remove(KEY_APK_DOWNLOAD_URL)
            .apply();
    }

    /** Valida el archivo completo antes de entregarlo al instalador. */
    @PluginMethod
    public void installDownloadedApk(PluginCall call) {
        if (!canInstallApps()) {
            JSObject ret = new JSObject();
            ret.put("needSettings", true);
            call.resolve(ret);
            return;
        }
        long id = call.getData().optLong("downloadId", prefs().getLong(KEY_APK_DOWNLOAD_ID, -1L));
        try {
            JSObject status = apkDownloadStatus(id);
            if (!"complete".equals(status.optString("status"))) {
                throw new IOException("La descarga todavía no está completa");
            }
            File apk = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS),
                prefs().getString(KEY_APK_DOWNLOAD_NAME, "reloadex-update.apk"));
            long expectedSize = prefs().getLong(KEY_APK_DOWNLOAD_SIZE, 0L);
            if (!apk.isFile() || apk.length() < 4 || (expectedSize > 0 && apk.length() != expectedSize)) {
                throw new IOException("[APK_SIZE_MISMATCH] El APK quedó incompleto o su tamaño no coincide. Reintenta la descarga.");
            }
            String expectedSha = prefs().getString(KEY_APK_DOWNLOAD_SHA, "");
            if (expectedSha.isEmpty()) {
                throw new IOException("[APK_HASH_MISSING] El release no publicó una huella SHA-256 verificable.");
            }
            if (!sha256(apk).equalsIgnoreCase(expectedSha)) {
                throw new IOException("[APK_HASH_MISMATCH] La huella del APK no coincide con la publicada. Descarga cancelada por seguridad.");
            }
            PackageManager packageManager = getContext().getPackageManager();
            int packageInfoFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? PackageManager.GET_SIGNING_CERTIFICATES
                : PackageManager.GET_SIGNATURES;
            PackageInfo archive = packageManager.getPackageArchiveInfo(apk.getAbsolutePath(), packageInfoFlags);
            if (archive == null || !getContext().getPackageName().equals(archive.packageName)) {
                throw new IOException("[APK_NOT_PARSEABLE] Android no pudo leer el paquete descargado. La descarga no se instalará.");
            }
            long targetVersion = prefs().getLong(KEY_APK_DOWNLOAD_VERSION, 0L);
            if (targetVersion > 0 && PackageInfoCompat.getLongVersionCode(archive) != targetVersion) {
                throw new IOException("[APK_VERSION_MISMATCH] El versionCode del APK no coincide con el release publicado.");
            }
            int requiredSdk = archive.applicationInfo == null ? 1 : archive.applicationInfo.minSdkVersion;
            if (requiredSdk > Build.VERSION.SDK_INT) {
                throw new IOException("[ANDROID_VERSION_TOO_OLD] Esta versión requiere Android " + requiredSdk + " o posterior.");
            }
            PackageInfo installed = packageManager.getPackageInfo(getContext().getPackageName(), packageInfoFlags);
            if (!hasCompatibleSigningIdentity(installed, archive)) {
                throw new IOException("[APK_SIGNER_MISMATCH] La firma del APK no coincide con la app instalada. Android no permitirá actualizarla.");
            }
            installApk(apk);
            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        } catch (Exception e) {
            String msg = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            call.reject("No se pudo instalar el APK: " + msg);
        }
    }

    private JSObject apkDownloadStatus(long id) {
        JSObject ret = new JSObject();
        ret.put("downloadId", id);
        ret.put("fileName", prefs().getString(KEY_APK_DOWNLOAD_NAME, ""));
        ret.put("targetVersion", prefs().getLong(KEY_APK_DOWNLOAD_VERSION, 0L));
        ret.put("downloaded", 0);
        ret.put("total", prefs().getLong(KEY_APK_DOWNLOAD_SIZE, 0L));
        ret.put("status", "none");
        ret.put("retryAttempts", prefs().getInt(KEY_APK_RETRY_COUNT, 0));
        ret.put("maxRetries", MAX_APK_RETRIES);
        if (id < 0) return ret;
        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) return ret;
        Cursor cursor = null;
        boolean failed = false;
        int failureReason = 0;
        try {
            cursor = manager.query(new DownloadManager.Query().setFilterById(id));
            if (cursor == null || !cursor.moveToFirst()) {
                ret.put("status", "missing");
                return ret;
            }
            int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            ret.put("downloaded", cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));
            long total = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
            if (total > 0) ret.put("total", total);
            String value = "pending";
            if (status == DownloadManager.STATUS_RUNNING) value = "running";
            else if (status == DownloadManager.STATUS_PAUSED) {
                value = "paused";
                ret.put("reason", cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON)));
            }
            else if (status == DownloadManager.STATUS_SUCCESSFUL) {
                value = "complete";
                prefs().edit().putInt(KEY_APK_RETRY_COUNT, 0).putLong(KEY_APK_RETRY_AFTER, 0L).apply();
            }
            else if (status == DownloadManager.STATUS_FAILED) {
                value = "failed";
                failed = true;
                failureReason = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                ret.put("reason", failureReason);
            }
            ret.put("status", value);
        } catch (Exception ignored) {
            ret.put("status", "missing");
        } finally {
            if (cursor != null) cursor.close();
        }
        if (failed && isRetryableApkFailure(failureReason)) {
            int attempts = prefs().getInt(KEY_APK_RETRY_COUNT, 0);
            if (attempts < MAX_APK_RETRIES) {
                long nextRetryAt = prefs().getLong(KEY_APK_RETRY_AFTER, 0L);
                long retryId = nextRetryAt <= System.currentTimeMillis()
                    ? retryFailedApkDownload(id, failureReason)
                    : -1L;
                if (retryId >= 0) return apkDownloadStatus(retryId);
                if (nextRetryAt > System.currentTimeMillis()) {
                    // La UI sigue consultando el trabajo; no presenta una caída
                    // momentánea como fallo terminal durante la espera.
                    ret.put("status", "retrying");
                    ret.put("retryAttempts", attempts);
                    ret.put("retryAfter", nextRetryAt);
                }
            }
        }
        return ret;
    }

    private long enqueueApkDownload(DownloadManager manager, String url, String fileName) {
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
            .setTitle("Actualización de Reloadex")
            .setDescription("Descargando APK. Puedes seguir usando la app.")
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setAllowedNetworkTypes(DownloadManager.Request.NETWORK_WIFI | DownloadManager.Request.NETWORK_MOBILE)
            .setAllowedOverRoaming(false)
            .setDestinationInExternalFilesDir(getContext(), Environment.DIRECTORY_DOWNLOADS, fileName);
        request.addRequestHeader("User-Agent", "Reloadex-Updater");
        request.addRequestHeader("Accept", "application/vnd.android.package-archive, application/octet-stream");
        return manager.enqueue(request);
    }

    private boolean isRetryableApkFailure(int reason) {
        return reason == DownloadManager.ERROR_UNKNOWN
            || reason == DownloadManager.ERROR_HTTP_DATA_ERROR
            || reason == DownloadManager.ERROR_CANNOT_RESUME
            || reason == DownloadManager.ERROR_UNHANDLED_HTTP_CODE;
    }

    /** Acepta la misma firma o una rotación cuyo linaje Android reconozca. */
    private boolean hasCompatibleSigningIdentity(PackageInfo installed, PackageInfo downloaded) {
        if (installed == null || downloaded == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            && installed.signingInfo != null && downloaded.signingInfo != null) {
            Signature[] installedSigners = installed.signingInfo.getApkContentsSigners();
            Signature[] downloadedSigners = downloaded.signingInfo.getApkContentsSigners();
            Signature[] downloadedHistory = downloaded.signingInfo.getSigningCertificateHistory();
            if (installedSigners == null || downloadedSigners == null
                || installedSigners.length == 0 || downloadedSigners.length == 0
                || downloadedHistory == null || downloadedHistory.length == 0) return false;

            for (Signature installedSigner : installedSigners) {
                boolean found = false;
                for (Signature downloadedSigner : downloadedSigners) {
                    if (MessageDigest.isEqual(installedSigner.toByteArray(), downloadedSigner.toByteArray())) {
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    for (Signature historicalSigner : downloadedHistory) {
                        if (MessageDigest.isEqual(installedSigner.toByteArray(), historicalSigner.toByteArray())) {
                            found = true;
                            break;
                        }
                    }
                }
                if (!found) return false;
            }
            return true;
        }

        Signature[] installedSigners = installed.signatures;
        Signature[] downloadedSigners = downloaded.signatures;
        if (installedSigners == null || downloadedSigners == null
            || installedSigners.length == 0 || installedSigners.length != downloadedSigners.length) return false;
        for (Signature installedSigner : installedSigners) {
            boolean found = false;
            for (Signature downloadedSigner : downloadedSigners) {
                if (MessageDigest.isEqual(installedSigner.toByteArray(), downloadedSigner.toByteArray())) {
                    found = true;
                    break;
                }
            }
            if (!found) return false;
        }
        return true;
    }

    /** Reencola los errores de red temporales con espera exponencial. */
    private synchronized long retryFailedApkDownload(long failedId, int reason) {
        if (!isRetryableApkFailure(reason)) return -1L;
        SharedPreferences preferences = prefs();
        if (preferences.getLong(KEY_APK_DOWNLOAD_ID, -1L) != failedId) return -1L;
        int attempts = preferences.getInt(KEY_APK_RETRY_COUNT, 0);
        if (attempts >= MAX_APK_RETRIES) return -1L;

        String url = preferences.getString(KEY_APK_DOWNLOAD_URL, "");
        String fileName = preferences.getString(KEY_APK_DOWNLOAD_NAME, "");
        if (url.isEmpty() || fileName.isEmpty()) return -1L;

        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) return -1L;
        manager.remove(failedId);
        File partial = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), fileName);
        if (partial.exists()) partial.delete();

        try {
            long newId = enqueueApkDownload(manager, url, fileName);
            long delay = Math.min(30000L, 2000L << Math.min(attempts, 4));
            preferences.edit()
                .putLong(KEY_APK_DOWNLOAD_ID, newId)
                .putInt(KEY_APK_RETRY_COUNT, attempts + 1)
                .putLong(KEY_APK_RETRY_AFTER, System.currentTimeMillis() + delay)
                .apply();
            return newId;
        } catch (Exception ignored) {
            return -1L;
        }
    }

    /** Abre Ajustes → Instalar aplicaciones desconocidas para esta app. */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir Ajustes: " + e.getMessage());
        }
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
    }

    private File filesDir() {
        return getContext().getFilesDir();
    }

    private File cacheDir() {
        return getContext().getCacheDir();
    }

    private File webRoot() {
        return new File(filesDir(), "web");
    }

    private long apkVersionCode() {
        try {
            PackageManager pm = getContext().getPackageManager();
            PackageInfo pi = pm.getPackageInfo(getContext().getPackageName(), 0);
            return PackageInfoCompat.getLongVersionCode(pi);
        } catch (Exception e) {
            return 1L;
        }
    }

    private String apkVersionName() {
        try {
            PackageManager pm = getContext().getPackageManager();
            PackageInfo pi = pm.getPackageInfo(getContext().getPackageName(), 0);
            return pi.versionName == null ? "" : pi.versionName;
        } catch (Exception e) {
            return "";
        }
    }

    private boolean canInstallApps() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    /**
     * Al instalar un APK nuevo, Capacitor vuelve a servir los assets del paquete.
     * Descartamos la copia local anterior y alineamos la versión web con la del APK.
     */
    private void normalizeForApkVersion() throws IOException {
        long apk = apkVersionCode();
        if (prefs().getLong(KEY_BASE_APK_VERSION, -1) == apk) return;
        deleteRecursively(webRoot());
        deleteRecursively(new File(filesDir(), "web-new"));
        prefs().edit()
            .putLong(KEY_BASE_APK_VERSION, apk)
            .putLong(KEY_WEB_VERSION, apk)
            .apply();
    }

    private void ensureBaseline(File mirror) throws IOException {
        if (mirror.isDirectory()) return;
        deleteRecursively(mirror);
        if (!mirror.mkdirs()) throw new IOException("No se pudo crear " + mirror);
        copyAssets("public", mirror);
    }

    private void copyAssets(String relative, File target) throws IOException {
        AssetManager am = getContext().getAssets();
        String[] children = am.list(relative);

        // Un directorio con contenido se reconstruye tal cual. Si antes había un
        // archivo con ese nombre, se retira para no repetir el error EISDIR.
        if (children != null && children.length > 0) {
            if (target.isFile() && !target.delete()) {
                throw new IOException("No se pudo retirar " + target);
            }
            if (!target.isDirectory() && !target.mkdirs()) {
                throw new IOException("No se pudo crear " + target);
            }
            for (String child : children) {
                copyAssets(relative.equals("") ? child : relative + "/" + child, new File(target, child));
            }
            return;
        }

        // AssetManager.list() también devuelve vacío para un archivo, así que
        // am.open() es la única forma fiable de saber si existe. Si falla, NO
        // creamos un directorio: eso hacía que el hash luego leyera una carpeta
        // y saliera "No se pudo calcular SHA-256".
        try (InputStream in = am.open(relative)) {
            File parent = target.getParentFile();
            if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
                throw new IOException("No se pudo crear " + parent);
            }
            if (target.isDirectory()) deleteRecursively(target);
            try (OutputStream out = new FileOutputStream(target)) {
                copy(in, out);
            }
        } catch (IOException notAFile) {
            throw new IOException("No existe el asset " + relative, notAFile);
        }
    }

    private void copyRecursively(File source, File target) throws IOException {
        if (source.isDirectory()) {
            if (!target.exists() && !target.mkdirs()) throw new IOException("No se pudo crear " + target);
            File[] children = source.listFiles();
            if (children != null) {
                for (File child : children) {
                    copyRecursively(child, new File(target, child.getName()));
                }
            }
            return;
        }
        File parent = target.getParentFile();
        if (parent != null) parent.mkdirs();
        try (InputStream in = new FileInputStream(source);
             OutputStream out = new FileOutputStream(target)) {
            copy(in, out);
        }
    }

    private void downloadToFile(String urlString, File dest, ProgressReporter reporter) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlString).openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(30000);
        conn.setReadTimeout(60000);
        conn.setRequestProperty("User-Agent", "Reloadex-Updater");
        conn.setRequestProperty("Accept", "application/octet-stream");

        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) {
            conn.disconnect();
            throw new IOException("HTTP " + code + " al descargar " + urlString);
        }

        long total = conn.getContentLengthLong();
        long downloaded = 0L;
        File part = new File(dest.getParentFile(), dest.getName() + ".part");
        try (InputStream in = new BufferedInputStream(conn.getInputStream(), 65536);
             OutputStream out = new BufferedOutputStream(new FileOutputStream(part), 65536)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
                downloaded += n;
                if (reporter != null) reporter.report(downloaded, total);
            }
        } finally {
            conn.disconnect();
        }
        if (!part.renameTo(dest)) throw new IOException("No se pudo guardar " + dest.getName());
        if (reporter != null) reporter.report(downloaded, total > 0 ? downloaded : total);
    }

    /** Envía el avance al WebView sin saturarlo con un evento por cada chunk. */
    private void notifyProgress(long downloaded, long total) {
        long now = System.currentTimeMillis();
        if (now - lastProgressAt < 120 && total > 0 && downloaded < total) return;
        lastProgressAt = now;
        JSObject data = new JSObject();
        data.put("phase", "download");
        data.put("downloaded", downloaded);
        data.put("total", total);
        notifyListeners(PROGRESS_EVENT, data);
    }

    private void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
    }

    private void unzip(File zip, File target) throws IOException {
        try (ZipInputStream zis = new ZipInputStream(new FileInputStream(zip))) {
            ZipEntry entry;
            byte[] buf = new byte[65536];
            String rootPath = target.getCanonicalPath();
            while ((entry = zis.getNextEntry()) != null) {
                String name = entry.getName().replace('\\', '/');
                if (name.startsWith("/") || name.contains("..")) continue;
                File out = new File(target, name);
                String canonical = out.getCanonicalPath();
                if (!canonical.equals(rootPath) && !canonical.startsWith(rootPath + File.separator)) continue;
                if (entry.isDirectory()) {
                    out.mkdirs();
                    continue;
                }
                File parent = out.getParentFile();
                if (parent != null) {
                    if (parent.isFile()) parent.delete();
                    parent.mkdirs();
                }
                if (out.isDirectory()) deleteRecursively(out);
                try (OutputStream fos = new FileOutputStream(out)) {
                    int n;
                    while ((n = zis.read(buf)) != -1) fos.write(buf, 0, n);
                }
                zis.closeEntry();
            }
        }
    }

    /**
     * Quita archivos que ya no existen en la versión destino. La ruta debe
     * compararse siempre desde la raíz: si se calcula desde el directorio que
     * se está recorriendo, `sprites/normal/100025.gif` se ve como `100025.gif`
     * y se borra aunque el manifest lo espere.
     */
    private void prune(File root, File dir, Map<String, String> wanted) {
        File[] children = dir.listFiles();
        if (children == null) return;
        for (File child : children) {
            String rel = relativeTo(root, child);
            if (child.isDirectory()) {
                prune(root, child, wanted);
                File[] rest = child.listFiles();
                if (rest != null && rest.length == 0) child.delete();
            } else if (!wanted.containsKey(rel) && !CAP_RUNTIME_FILES.contains(rel)) {
                child.delete();
            }
        }
    }

    private String relativeTo(File root, File file) {
        String rootPath = root.getAbsolutePath() + File.separator;
        String path = file.getAbsolutePath();
        return path.startsWith(rootPath) ? path.substring(rootPath.length()).replace(File.separatorChar, '/') : "";
    }

    private void verifyHashes(File root, Map<String, String> wanted) throws IOException {
        for (Map.Entry<String, String> entry : wanted.entrySet()) {
            File file = new File(root, entry.getKey().replace('/', File.separatorChar));
            if (!file.isFile()) {
                // La copia local puede venir de un APK anterior que no tenia este
                // archivo. Si el APK actual lo trae en assets, lo recuperamos; el
                // hash de abajo decide si sirve.
                File parent = file.getParentFile();
                if (parent != null) parent.mkdirs();
                try {
                    copyAssets("public/" + entry.getKey(), file);
                } catch (IOException missing) {
                    throw new IOException("Falta el archivo " + entry.getKey()
                        + " (no está en la copia local ni en el APK)");
                }
                if (!file.isFile()) throw new IOException("Falta el archivo " + entry.getKey());
            }
            if (!sha256(file).equals(entry.getValue())) {
                throw new IOException("Hash incorrecto en " + entry.getKey());
            }
        }
    }

    private String sha256(File file) throws IOException {
        if (!file.isFile()) {
            throw new IOException("No se pudo calcular SHA-256: " + file.getName() + " no es un archivo");
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = new FileInputStream(file)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) != -1) md.update(buf, 0, n);
            }
            StringBuilder sb = new StringBuilder();
            for (byte b : md.digest()) sb.append(String.format("%02x", b & 0xff));
            return sb.toString();
        } catch (Exception e) {
            throw new IOException("No se pudo calcular SHA-256 de " + file.getName()
                + ": " + e.getMessage(), e);
        }
    }

    private void swap(File mirror, File staging) throws IOException {
        File old = new File(filesDir(), "web-old");
        deleteRecursively(old);
        if (!mirror.renameTo(old)) throw new IOException("No se pudo retirar la web anterior");
        if (!staging.renameTo(mirror)) {
            old.renameTo(mirror);
            throw new IOException("No se pudo activar la web nueva");
        }
        deleteRecursively(old);
    }

    private void persistServerPath(File mirror) {
        getContext().getSharedPreferences(CAP_PREFS, Activity.MODE_PRIVATE)
            .edit()
            .putString(CAP_SERVER_PATH, mirror.getAbsolutePath())
            .apply();
    }

    private void installApk(File apk) throws IOException {
        Uri uri = FileProvider.getUriForFile(
            getContext(), getContext().getPackageName() + ".fileprovider", apk
        );
        Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        intent.putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true);
        getContext().startActivity(intent);
    }

    private void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) deleteRecursively(child);
        }
        file.delete();
    }
}
