package com.github.soundpod.control

import android.content.Context
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Zybe Control Panel runtime.
 *
 * The owner (Shiva) edits everything from the standalone HTML control panel and
 * exports a `zybe_control.json` file. That file is pushed to a hosted URL (or
 * bundled as an asset). This manager loads it and exposes it to the app.
 *
 * App behavior with this system:
 *  - ZERO ads by default. Ads only appear when the owner enables them from the
 *    control panel and sets a future start date / duration.
 *  - Featured songs/artists injected into Quick Picks & search.
 *  - An opening message dialog shown once per published version.
 */
object ZybeControlPanelManager {

    private const val TAG = "ZybeControlPanel"

    /**
     * Where the app fetches the config from. Upload the JSON exported by the
     * HTML panel to any static host (GitHub raw, Firebase, your server) and put
     * the direct URL here. Falls back to the bundled asset when unreachable.
     */
    var configUrl: String? = null

    private const val ASSET_FALLBACK = "zybe_control.json"
    private const val CACHE_FILE = "zybe_control_cache.json"

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    @Serializable
    data class FeaturedSong(
        val videoId: String = "",
        val title: String = "",
        val artist: String = "",
        val thumbnailUrl: String? = null
    )

    @Serializable
    data class FeaturedArtist(
        val browseId: String = "",
        val name: String = "",
        val thumbnailUrl: String? = null
    )

    @Serializable
    data class AdSettings(
        val enabled: Boolean = false,
        val headline: String = "",
        val message: String = "",
        val imageUrl: String? = null,
        val actionUrl: String? = null,
        val actionText: String = "Check it out",
        /** ISO instant (epoch millis). Ad shows from this time... */
        val startAt: Long = 0L,
        /** ...until this time. 0 = forever once enabled. */
        val endAt: Long = 0L,
        /** Show at most once every N hours per device. 0 = every launch while active. */
        val repeatIntervalHours: Int = 24,
        /** Where to inject: "opening" = splash-style dialog, "home_banner" = home banner. */
        val placement: String = "opening"
    )

    @Serializable
    data class ControlConfig(
        val version: Int = 1,
        /** Bump this to re-trigger the opening message on devices. */
        val messageVersion: Int = 0,
        val openingMessageEnabled: Boolean = false,
        val openingMessageTitle: String = "",
        val openingMessageBody: String = "",
        val openingMessageImageUrl: String? = null,
        val featuredSongs: List<FeaturedSong> = emptyList(),
        val featuredArtists: List<FeaturedArtist> = emptyList(),
        val ad: AdSettings = AdSettings(),
        /** Fully custom announcement card shown on home. Empty = hidden. */
        val homeBannerText: String? = null,
        val homeBannerUrl: String? = null
    )

    private val _config = MutableStateFlow(ControlConfig())
    val config: StateFlow<ControlConfig> = _config

    private var loaded = false

    fun initialize(context: Context, url: String? = null) {
        if (loaded) return
        loaded = true
        url?.let { configUrl = it }

        // 1) Instant load from cache so UI never waits on network
        loadFromCache(context)

        // 2) Refresh from network in background
        scope.launch {
            val fresh = fetchRemoteConfig() ?: loadAssetFallback(context)
            if (fresh != null) {
                saveToCache(context, fresh)
                withContext(Dispatchers.Main) { _config.value = fresh }
            }
        }
    }

    private fun loadFromCache(context: Context) {
        runCatching {
            val file = File(context.filesDir, CACHE_FILE)
            if (file.exists()) {
                _config.value = json.decodeFromString(ControlConfig.serializer(), file.readText())
            }
        }.onFailure { Log.w(TAG, "cache load failed", it) }
    }

    private fun saveToCache(context: Context, config: ControlConfig) {
        runCatching {
            File(context.filesDir, CACHE_FILE).writeText(json.encodeToString(ControlConfig.serializer(), config))
        }.onFailure { Log.w(TAG, "cache save failed", it) }
    }

    private fun fetchRemoteConfig(): ControlConfig? {
        val url = configUrl ?: return null
        return runCatching {
            val conn = URL(url).openConnection() as HttpURLConnection
            conn.connectTimeout = 8000
            conn.readTimeout = 8000
            conn.setRequestProperty("Cache-Control", "no-cache")
            try {
                if (conn.responseCode !in 200..299) return@runCatching null
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                json.decodeFromString(ControlConfig.serializer(), body)
            } finally {
                conn.disconnect()
            }
        }.getOrNull()
    }

    private fun loadAssetFallback(context: Context): ControlConfig? {
        return runCatching {
            val text = context.assets.open(ASSET_FALLBACK).bufferedReader().use { it.readText() }
            json.decodeFromString(ControlConfig.serializer(), text)
        }.getOrNull()
    }

    // ---------- helpers used by the UI ----------

    fun isAdActive(now: Long = System.currentTimeMillis()): Boolean {
        val ad = _config.value.ad
        if (!ad.enabled) return false
        if (ad.startAt in 1..now == false && ad.startAt != 0L && now < ad.startAt) return false
        if (ad.endAt != 0L && now > ad.endAt) return false
        return ad.headline.isNotBlank() || ad.message.isNotBlank() || !ad.imageUrl.isNullOrBlank()
    }

    fun isAdDue(lastShownAt: Long, now: Long = System.currentTimeMillis()): Boolean {
        val ad = _config.value.ad
        if (ad.repeatIntervalHours <= 0) return true
        return now - lastShownAt >= ad.repeatIntervalHours * 3_600_000L
    }

    /** Import a config that the owner pasted/synced into the app manually. */
    fun importConfig(context: Context, text: String): Boolean {
        return runCatching {
            val parsed = json.decodeFromString(ControlConfig.serializer(), text)
            saveToCache(context, parsed)
            _config.value = parsed
            true
        }.getOrDefault(false)
    }
}
