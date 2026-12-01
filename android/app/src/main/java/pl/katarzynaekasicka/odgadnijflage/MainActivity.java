package pl.katarzynaekasicka.odgadnijflage;

import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.ScriptHandler;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/** Offline host. Locale messages are restricted to the bundled main-frame origin; no network permission. */
public final class MainActivity extends ComponentActivity {
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String START_URL = "https://" + HOST + "/assets/www/index.html";
    private FrameLayout root;
    private WebView webView;
    private boolean backPending;
    private boolean exitShowing;
    private String languageCode;
    private ScriptHandler languageScript;
    private AlertDialog exitDialog;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        languageCode = preferredNativeLanguage();
        setTitle(localString(R.string.app_name));
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(8, 5, 30));
        setContentView(root);
        WindowCompat.getInsetsController(getWindow(), root).setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), root).setAppearanceLightNavigationBars(false);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            view.setPadding(safe.left, safe.top, safe.right, Math.max(safe.bottom, ime.bottom));
            return insets;
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { handleGameBack(); }
        });
        createGame();
    }

    @SuppressLint("SetJavaScriptEnabled") // Only verified HTML packaged inside this APK is loaded.
    private void createGame() {
        root.removeAllViews();
        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(8, 5, 30));
        webView.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        installLanguageStartScript();
        if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, "AndroidLocale", Collections.singleton("https://" + HOST),
                    (view, message, origin, mainFrame, reply) -> {
                        if (!mainFrame || !"https".equals(origin.getScheme()) || !HOST.equals(origin.getHost())) return;
                        try {
                            String next = message.getData();
                            if ("pl".equals(next) || "en".equals(next)) setNativeLanguage(next, true);
                        } catch (IllegalStateException ignored) { /* Only locale strings are accepted. */ }
                    });
        }
        webView.setWebViewClient(new WebViewClientCompat() {
            @Override public void onPageFinished(WebView view, String url) { refreshNativeLanguage(); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getHost())) {
                    WebResourceResponse local = loader.shouldInterceptRequest(uri);
                    if (local != null) return local;
                }
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Local content only",
                        Collections.emptyMap(), new ByteArrayInputStream("Blocked".getBytes(StandardCharsets.UTF_8)));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Do not allow a local page to navigate to an external website, file, or intent.
                return !START_URL.equals(request.getUrl().toString());
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, androidx.webkit.WebResourceErrorCompat error) {
                if (request.isForMainFrame()) showLoadError();
            }
            @Override public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                if (webView == view) { root.removeView(view); view.destroy(); webView = null; languageScript = null; }
                showLoadError();
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                if (BuildConfig.DEBUG) android.util.Log.d("FlagGame", message.message());
                return true;
            }
        });
        root.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        webView.loadUrl(START_URL);
    }

    private void handleGameBack() {
        if (webView == null) { confirmExit(); return; }
        if (backPending || exitShowing) return;
        backPending = true;
        webView.evaluateJavascript("({handled:Boolean(window.AndroidGame && window.AndroidGame.back()),language:window.FlagI18n ? window.FlagI18n.language : null})", result -> {
            backPending = false;
            if (isFinishing() || isDestroyed()) return;
            boolean handled = false;
            try {
                org.json.JSONObject value = new org.json.JSONObject(result);
                setNativeLanguage(value.optString("language"), true);
                handled = value.optBoolean("handled");
            } catch (org.json.JSONException ignored) { /* Loading page: offer the native close dialog. */ }
            if (!handled) confirmExit();
        });
    }

    private void confirmExit() {
        if (exitShowing || isFinishing() || isDestroyed()) return;
        exitShowing = true;
        if (webView != null) webView.evaluateJavascript("window.AndroidGame && window.AndroidGame.pause()", null);
        exitDialog = new AlertDialog.Builder(this)
                .setTitle(localString(R.string.close_title))
                .setMessage(localString(R.string.close_message))
                .setNegativeButton(localString(R.string.keep_playing), null)
                .setPositiveButton(localString(R.string.close_game), (dialog, which) -> finish())
                .setOnDismissListener(dialog -> {
                    exitShowing = false;
                    exitDialog = null;
                    if (webView != null && !isFinishing()) webView.evaluateJavascript("window.AndroidGame && window.AndroidGame.resume()", null);
                }).show();
    }

    private void showLoadError() {
        if (isFinishing() || isDestroyed()) return;
        root.removeAllViews();
        if (webView != null) { webView.destroy(); webView = null; languageScript = null; }
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(android.view.Gravity.CENTER);
        int padding = (int) (24 * getResources().getDisplayMetrics().density);
        panel.setPadding(padding, padding, padding, padding);
        TextView message = new TextView(this);
        message.setText(localString(R.string.load_error));
        message.setTextColor(Color.WHITE);
        message.setTextSize(18);
        Button retry = new Button(this);
        retry.setText(localString(R.string.retry));
        retry.setOnClickListener(view -> createGame());
        panel.addView(message); panel.addView(retry);
        root.addView(panel, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private static String supportedLanguage(String value) {
        return "pl".equals(value) ? "pl" : "en";
    }

    private String preferredNativeLanguage() {
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            android.app.LocaleManager manager = getSystemService(android.app.LocaleManager.class);
            if (manager != null && !manager.getApplicationLocales().isEmpty()) {
                return supportedLanguage(manager.getApplicationLocales().get(0).getLanguage());
            }
        }
        String stored = getSharedPreferences("flag-game-native", MODE_PRIVATE).getString("language", null);
        if ("pl".equals(stored) || "en".equals(stored)) return stored;
        return supportedLanguage(getResources().getConfiguration().getLocales().get(0).getLanguage());
    }

    private String localString(int resourceId) {
        android.content.res.Configuration config = new android.content.res.Configuration(getResources().getConfiguration());
        config.setLocale(java.util.Locale.forLanguageTag(languageCode == null ? preferredNativeLanguage() : languageCode));
        return createConfigurationContext(config).getString(resourceId);
    }

    private void installLanguageStartScript() {
        if (webView == null || !androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) return;
        if (languageScript != null) languageScript.remove();
        languageScript = WebViewCompat.addDocumentStartJavaScript(webView,
                "window.__ANDROID_PREFERRED_LANGUAGE__='" + languageCode + "';",
                Collections.singleton("https://" + HOST));
    }

    private void setNativeLanguage(String next, boolean updateSystem) {
        if (!"pl".equals(next) && !"en".equals(next)) return;
        boolean changed = !next.equals(languageCode);
        languageCode = next;
        getSharedPreferences("flag-game-native", MODE_PRIVATE).edit().putString("language", next).apply();
        setTitle(localString(R.string.app_name));
        if (changed) installLanguageStartScript();
        if (exitDialog != null && exitDialog.isShowing()) {
            exitDialog.setTitle(localString(R.string.close_title));
            exitDialog.setMessage(localString(R.string.close_message));
            exitDialog.getButton(AlertDialog.BUTTON_NEGATIVE).setText(localString(R.string.keep_playing));
            exitDialog.getButton(AlertDialog.BUTTON_POSITIVE).setText(localString(R.string.close_game));
        }
        if (updateSystem && android.os.Build.VERSION.SDK_INT >= 33) {
            android.app.LocaleManager manager = getSystemService(android.app.LocaleManager.class);
            if (manager != null && !manager.getApplicationLocales().toLanguageTags().equals(next)) {
                manager.setApplicationLocales(android.os.LocaleList.forLanguageTags(next));
            }
        }
    }

    private void refreshNativeLanguage() {
        if (webView == null) return;
        webView.evaluateJavascript("window.FlagI18n ? window.FlagI18n.language : null", value -> {
            if (isFinishing() || isDestroyed()) return;
            if ("\"pl\"".equals(value)) setNativeLanguage("pl", true);
            else if ("\"en\"".equals(value)) setNativeLanguage("en", true);
        });
    }

    @Override public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (android.os.Build.VERSION.SDK_INT >= 33 && webView != null) {
            android.app.LocaleManager manager = getSystemService(android.app.LocaleManager.class);
            String next = manager != null && !manager.getApplicationLocales().isEmpty()
                    ? supportedLanguage(manager.getApplicationLocales().get(0).getLanguage())
                    : supportedLanguage(newConfig.getLocales().get(0).getLanguage());
            setNativeLanguage(next, false);
            webView.evaluateJavascript("window.FlagI18n && window.FlagI18n.setLanguage('" + next + "')", null);
        }
    }

    @Override protected void onPause() {
        if (webView != null) {
            refreshNativeLanguage();
            webView.evaluateJavascript("window.AndroidGame && window.AndroidGame.pause()", null);
            webView.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.evaluateJavascript("window.AndroidGame && window.AndroidGame.resume()", null);
        }
    }
    @Override protected void onDestroy() {
        if (webView != null) { root.removeView(webView); webView.destroy(); webView = null; languageScript = null; }
        super.onDestroy();
    }
}
