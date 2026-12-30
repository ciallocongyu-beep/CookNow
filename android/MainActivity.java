package org.youshachi.cooknow;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.Window;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

/** Web assets are packaged inside the APK. The app has no Internet permission,
 * file chooser, JS-to-Java interface or remote update mechanism. */
public final class MainActivity extends Activity {
    static final String ROOT="https://appassets.androidplatform.net/";
    private WebView view;
    private FrameLayout content;
    static final int LIGHT_PAPER=0xfffffcf5;
    static final int DARK_PAPER=0xff13221d;

    // The native inset area and the web surface must always use the same paper.
    private void applyTheme(boolean dark) {
        int paper=dark?DARK_PAPER:LIGHT_PAPER;
        content.setBackgroundColor(paper);
        view.setBackgroundColor(paper);
        Window window=getWindow();
        if(Build.VERSION.SDK_INT<35) {
            window.setStatusBarColor(paper);
            window.setNavigationBarColor(paper);
        }
        if(Build.VERSION.SDK_INT>=29) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }
        if(Build.VERSION.SDK_INT>=30) {
            WindowInsetsController c=window.getInsetsController();
            int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                     WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(c!=null)c.setSystemBarsAppearance(dark?0:mask,mask);
        } else {
            View decor=window.getDecorView();
            int mask=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
                     View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int flags=decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(dark ? flags & ~mask : flags | mask);
        }
        if(getPreferences(MODE_PRIVATE).getBoolean("dark",false)!=dark)
            getPreferences(MODE_PRIVATE).edit().putBoolean("dark",dark).apply();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        content=new FrameLayout(this);
        if(Build.VERSION.SDK_INT>=35) {
            content.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets bars=i.getInsets(WindowInsets.Type.systemBars()
                    |WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        view = new WebView(this);
        content.addView(view,new FrameLayout.LayoutParams(-1,-1));
        setContentView(content);
        applyTheme(getPreferences(MODE_PRIVATE).getBoolean("dark",false));
        WebSettings config=view.getSettings();
        config.setDomStorageEnabled(true);
        config.setLoadsImagesAutomatically(true);
        config.setUserAgentString(config.getUserAgentString()+" CookNowAndroid/2");
        config.setAllowContentAccess(false);
        config.setAllowFileAccess(false);
        config.setAllowFileAccessFromFileURLs(false);
        config.setAllowUniversalAccessFromFileURLs(false);
        config.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        config.setBlockNetworkLoads(true);
        config.setJavaScriptCanOpenWindowsAutomatically(false);
        config.setJavaScriptEnabled(true);
        view.setWebViewClient(new KitchenClient());
        view.setWebChromeClient(new WebChromeClient());
        view.loadUrl(ROOT+"index.html");
    }

    static boolean isVideo(String url) {
        return url.matches("https://www\\.bilibili\\.com/video/BV[A-Za-z0-9]{10}/(\\?t=[0-9]{1,6})?");
    }

    static boolean isReference(String url) {
        return url.matches("https://home\\.meishichina\\.com/recipe-[0-9]+\\.html")
            || url.matches("https://github\\.com/Anduin2017/HowToCook/blob/[a-f0-9]{40}/dishes/[a-zA-Z0-9_/%()\\-\\p{IsHan}]+\\.md")
            || url.equals("https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures");
    }
    private final class KitchenClient extends WebViewClient {
        @Override public void onPageFinished(WebView web, String url) {
            if((ROOT+"index.html").equals(url)) {
                web.evaluateJavascript("document.documentElement.dataset.theme === 'dark'", value->{
                    if(view==web && ("true".equals(value)||"false".equals(value)))
                        applyTheme("true".equals(value));
                });
            }
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView web, WebResourceRequest request) {
            String url=request.getUrl().toString();
            if((ROOT+"index.html").equals(url) && "GET".equals(request.getMethod())){
                try {
                    InputStream stream=getAssets().open("index.html");
                    return new WebResourceResponse("text/html","utf-8",stream);
                } catch (IOException missing) {
                    // No network fallback for a damaged offline package.
                }
            }
            return new WebResourceResponse("text/plain","utf-8",404,"Not Found",
                Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest request) {
            if(!request.isForMainFrame())return true;
            String url=request.getUrl().toString();
            if(url.equals("cooknow://theme/dark")||url.equals("cooknow://theme/light")){
                applyTheme(url.endsWith("/dark"));
                return true;
            }
            if(url.equals("cooknow://screen/on")||url.equals("cooknow://screen/off")){
                web.setKeepScreenOn(url.endsWith("/on"));
                return true;
            }
            if((isVideo(url)||isReference(url))&&request.hasGesture()){
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException ex) {
                    Toast.makeText(MainActivity.this,"没有可打开网页的应用，请复制链接。",Toast.LENGTH_LONG).show();
                }
                return true;
            }
            return !url.equals(ROOT+"index.html");
        }
    }
    @Override public void onBackPressed() {
        view.evaluateJavascript("window.cookBack ? window.cookBack() : false", handled->{
            if(!"true".equals(handled))finish();
        });
    }
    @Override protected void onPause(){view.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();view.onResume();}
    @Override protected void onDestroy(){
        if(view!=null){((FrameLayout)view.getParent()).removeView(view);view.destroy();view=null;}
        super.onDestroy();
    }
}
