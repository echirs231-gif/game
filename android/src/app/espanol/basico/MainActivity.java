package app.espanol.basico;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Locale;

/**
 * Обёртка над веб-версией приложения (assets/www).
 * Даёт странице голос (TextToSpeech) и распознавание речи (SpeechRecognizer) через window.NativeBridge.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int REQ_MIC = 1;
    private static final int REQ_NOTIFY = 2;
    private static final int ANIL = 0xFF2E3FD9;

    private FrameLayout root;
    private WebView web;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private volatile String currentUtterance = "";
    private int utteranceCounter = 0;
    private SpeechRecognizer recognizer;
    private String pendingLang = "es-US";
    private float density = 1f;
    private int bottomInset = 0;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        density = getResources().getDisplayMetrics().density;

        root = new FrameLayout(this);
        root.setBackgroundColor(ANIL);
        web = new WebView(this);
        web.setBackgroundColor(ANIL);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        setupInsets();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "NativeBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!HOST.equals(uri.getHost())) return null;
                String path = uri.getPath();
                if (path == null || path.equals("/")) path = "/index.html";
                try {
                    InputStream in = getAssets().open("www" + path);
                    String mime = mimeType(path);
                    boolean text = mime.startsWith("text/") || mime.equals("application/json");
                    return new WebResourceResponse(mime, text ? "utf-8" : null, in);
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (HOST.equals(uri.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pushInsets();
                if (ttsReady) emit("tts-ready", "");
            }
        });

        tts = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS) return;
            ttsReady = pickSpanish();
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String id) {
                    if (id.equals(currentUtterance)) emit("tts-start", "");
                }

                @Override
                public void onDone(String id) {
                    if (id.equals(currentUtterance)) emit("tts-end", "");
                }

                @Override
                public void onError(String id) {
                    if (id.equals(currentUtterance)) emit("tts-end", "");
                }
            });
            emit("tts-ready", "");
        });

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }

        web.loadUrl("https://" + HOST + "/index.html");
    }

    // ---------- Отступы под системные панели ----------
    private void setupInsets() {
        if (Build.VERSION.SDK_INT < 30) return; // на старых Android окно само отступает от панелей
        getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
            android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
            // Сверху — под статус-бар. Снизу страница сама рисует нижнее меню над панелью навигации,
            // а когда открыта клавиатура — сжимаем страницу, чтобы поле ввода было видно.
            v.setPadding(bars.left, bars.top, bars.right, ime.bottom);
            bottomInset = ime.bottom > 0 ? 0 : bars.bottom;
            pushInsets();
            return WindowInsets.CONSUMED;
        });
    }

    private void pushInsets() {
        if (web == null) return;
        int px = Math.round(bottomInset / density);
        web.evaluateJavascript("document.documentElement.style.setProperty('--sab','" + px + "px')", null);
    }

    private void goBack() {
        if (web.canGoBack()) web.goBack();
        else finish();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        goBack();
    }

    // ---------- Голос ----------
    private boolean pickSpanish() {
        Locale[] candidates = {
                new Locale("es", "US"), new Locale("es", "MX"), new Locale("es", "419"),
                new Locale("es", "ES"), new Locale("es")
        };
        for (Locale l : candidates) {
            int r = tts.setLanguage(l);
            if (r >= TextToSpeech.LANG_AVAILABLE) return true;
        }
        return false;
    }

    // ---------- Распознавание речи ----------
    private void startListening(String lang) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            emit("stt-error", "unavailable");
            return;
        }
        if (tts != null) tts.stop();
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(new Listener());
        } else {
            recognizer.cancel();
        }
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        recognizer.startListening(i);
    }

    private class Listener implements RecognitionListener {
        @Override public void onReadyForSpeech(Bundle params) { emit("stt-start", ""); }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float rmsdB) { }
        @Override public void onBufferReceived(byte[] buffer) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onPartialResults(Bundle partialResults) { }
        @Override public void onEvent(int eventType, Bundle params) { }

        @Override
        public void onResults(Bundle results) {
            ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (list == null || list.isEmpty()) emit("stt-error", "no-speech");
            else emit("stt-result", new JSONArray(list).toString());
        }

        @Override
        public void onError(int error) {
            String code;
            switch (error) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                    code = "no-speech"; break;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                case SpeechRecognizer.ERROR_SERVER:
                case 12: // ERROR_LANGUAGE_NOT_SUPPORTED
                case 13: // ERROR_LANGUAGE_UNAVAILABLE
                    code = "network"; break;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    code = "no-permission"; break;
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                    code = "busy"; break;
                default:
                    code = "other";
            }
            emit("stt-error", code);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        if (requestCode == REQ_NOTIFY) {
            if (results.length == 0 || results[0] != PackageManager.PERMISSION_GRANTED) emit("notify-denied", "");
            return;
        }
        if (requestCode != REQ_MIC) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) startListening(pendingLang);
        else emit("stt-error", "no-permission");
    }

    // ---------- Мост для страницы ----------
    private class Bridge {
        @JavascriptInterface
        public boolean ttsReady() {
            return ttsReady;
        }

        @JavascriptInterface
        public void speak(String text, float rate) {
            speakPitch(text, rate, 1f);
        }

        // Высота голоса нужна, чтобы два собеседника в диалоге звучали по-разному.
        @JavascriptInterface
        public void speakPitch(String text, float rate, float pitch) {
            if (!ttsReady) {
                emit("tts-end", "");
                return;
            }
            String id;
            synchronized (MainActivity.this) {
                id = "u" + (++utteranceCounter);
            }
            currentUtterance = id;
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
        }

        @JavascriptInterface
        public void stopSpeaking() {
            currentUtterance = "";
            if (tts != null) tts.stop();
        }

        @JavascriptInterface
        public String getReminder() {
            return "{\"on\":" + Reminder.isOn(MainActivity.this) + ",\"h\":" + Reminder.hour(MainActivity.this)
                    + ",\"m\":" + Reminder.minute(MainActivity.this) + "}";
        }

        @JavascriptInterface
        public void setReminder(int hour, int minute) {
            Reminder.enable(MainActivity.this, hour, minute);
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY));
            }
        }

        @JavascriptInterface
        public void cancelReminder() {
            Reminder.disable(MainActivity.this);
        }

        @JavascriptInterface
        public void openTtsSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent("com.android.settings.TTS_SETTINGS"));
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_SETTINGS));
                }
            });
        }

        @JavascriptInterface
        public void listen(String lang) {
            runOnUiThread(() -> {
                pendingLang = lang;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                } else {
                    startListening(lang);
                }
            });
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> {
                if (recognizer != null) recognizer.stopListening();
            });
        }
    }

    private void emit(String type, String payload) {
        runOnUiThread(() -> {
            if (web == null) return;
            web.evaluateJavascript("window.__nativeEvent && window.__nativeEvent("
                    + JSONObject.quote(type) + "," + JSONObject.quote(payload) + ")", null);
        });
    }

    private static String mimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json") || path.endsWith(".webmanifest")) return "application/json";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (tts != null) tts.stop();
        if (recognizer != null) recognizer.cancel();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        if (recognizer != null) recognizer.destroy();
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }
}
