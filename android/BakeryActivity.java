package games.butteralley.toast;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;

public final class BakeryActivity extends Activity {
    private static final String ORIGIN = "appassets.androidplatform.net";
    private WebView game;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        final int paper = Color.rgb(251, 241, 218);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(paper);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        frame.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        game = new WebView(this);
        game.setBackgroundColor(paper);
        game.getSettings().setJavaScriptEnabled(true);
        game.getSettings().setDomStorageEnabled(true);
        game.getSettings().setAllowFileAccess(false);
        game.getSettings().setAllowContentAccess(false);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String path = url.getPath();
                if (ORIGIN.equals(url.getHost()) && path != null && path.matches("/assets/[A-Za-z0-9_./-]+") && !path.contains("..")) {
                    try {
                        String type = path.endsWith(".js") ? "application/javascript" : path.endsWith(".css") ? "text/css"
                            : path.endsWith(".webp") ? "image/webp" : path.endsWith(".png") ? "image/png"
                            : path.endsWith(".ttf") ? "font/ttf" : path.endsWith(".webmanifest") ? "application/manifest+json" : "text/html";
                        return new WebResourceResponse(type, type.startsWith("image/") || type.startsWith("font/") ? null : "UTF-8",
                            getAssets().open(path.substring(8)));
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
        });
        frame.addView(game);
        setContentView(frame);
        game.loadUrl("https://" + ORIGIN + "/assets/index.html");
    }

    @Override public void onBackPressed() {
        game.evaluateJavascript("window.butterBack && window.butterBack()", result -> {
            if (!"true".equals(result)) super.onBackPressed();
        });
    }
    @Override protected void onPause() {
        game.evaluateJavascript("window.butterPause && window.butterPause()", null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
    }
}
