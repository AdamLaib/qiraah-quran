package app.qiraah.quran;

import android.graphics.Color;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Collections;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            // Allow gapless ayah auto-advance and 3x/inf looping in AudioDock without extra taps
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setDomStorageEnabled(true);

            // Minimal JS bridge for crisp native haptics and status-bar theme sync
            webView.addJavascriptInterface(new QiraahAndroidBridge(webView), "QiraahAndroid");

            // Exclude right-edge Wave Fast-Scroller rail from Android's edge Back gesture (API 29+)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                webView.addOnLayoutChangeListener((v, left, top, right, bottom, oldL, oldT, oldR, oldB) -> {
                    int width = right - left;
                    int height = bottom - top;
                    if (width > 0 && height > 0) {
                        float density = getResources().getDisplayMetrics().density;
                        int railWidthPx = Math.round(44 * density);
                        int topMarginPx = Math.round(72 * density);
                        int bottomMarginPx = Math.round(72 * density);
                        // Android caps exclusion height per edge to 200dp in parts of the screen;
                        // center exclusion rect over the primary thumb-scrubbing zone.
                        int maxBandPx = Math.round(200 * density);
                        int centerY = height / 2;
                        int bandTop = Math.max(topMarginPx, centerY - maxBandPx / 2);
                        int bandBottom = Math.min(height - bottomMarginPx, bandTop + maxBandPx);
                        if (bandBottom > bandTop) {
                            Rect rightRailRect = new Rect(width - railWidthPx, bandTop, width, bandBottom);
                            v.setSystemGestureExclusionRects(Collections.singletonList(rightRailRect));
                        }
                    }
                });
            }
        }

        applyThemeBars("light");

        // Intercept Android Back button so overlays (Quick-Jump, Tafsir, Popover) close before exiting
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    return;
                }
                wv.evaluateJavascript(
                    "(function(){ return window.__qiraahHandleBack ? window.__qiraahHandleBack() : false; })()",
                    result -> {
                        if (!"true".equals(result)) {
                            setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                            setEnabled(true);
                        }
                    }
                );
            }
        });
    }

    private void applyThemeBars(String theme) {
        runOnUiThread(() -> {
            Window window = getWindow();
            View decor = window.getDecorView();
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
            int bgColor;
            boolean lightBars;
            if ("dark".equals(theme)) {
                bgColor = Color.parseColor("#0E0E0D");
                lightBars = false;
            } else if ("sepia".equals(theme)) {
                bgColor = Color.parseColor("#F5EFE1");
                lightBars = true;
            } else {
                bgColor = Color.parseColor("#FCFCFB");
                lightBars = true;
            }
            window.setStatusBarColor(bgColor);
            window.setNavigationBarColor(bgColor);
            if (controller != null) {
                controller.setAppearanceLightStatusBars(lightBars);
                controller.setAppearanceLightNavigationBars(lightBars);
            }
        });
    }

    private final class QiraahAndroidBridge {
        private final WebView webView;

        QiraahAndroidBridge(WebView webView) {
            this.webView = webView;
        }

        @JavascriptInterface
        public void tickHaptic() {
            webView.post(() ->
                webView.performHapticFeedback(
                    HapticFeedbackConstants.CLOCK_TICK,
                    HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING
                )
            );
        }

        @JavascriptInterface
        public void setTheme(String theme) {
            applyThemeBars(theme);
        }
    }
}
