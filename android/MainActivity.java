package org.youshachi.cooknow;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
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

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout content=new FrameLayout(this);
        content.setBackgroundColor(0xfffffcf5);
        if(Build.VERSION.SDK_INT>=35) {
            content.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets bars=i.getInsets(WindowInsets.Type.systemBars()
                    |WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            });
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        view = new WebView(this);
        content.addView(view,new FrameLayout.LayoutParams(-1,-1));
        setContentView(content);
        view.setBackgroundColor(0xfffffcf5);
        WebSettings config=view.getSettings();
        config.setDomStorageEnabled(true);
        config.setUserAgentString(config.getUserAgentString()+" CookNowAndroid/1");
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
        @Override public WebResourceResponse shouldInterceptRequest(WebView web, WebResourceRequest request) {
            String url=request.getUrl().toString();
            if(url.startsWith(ROOT) && request.getMethod().equals("GET")){
                String path=url.substring(ROOT.length());
                boolean html=path.equals("index.html");
                if(html||path.matches("art/[a-z-]+\\.png")){
                    try {
                        InputStream stream=getAssets().open(path);
                        return new WebResourceResponse(html?"text/html":"image/png",html?"utf-8":null,stream);
                    } catch (IOException missing) {
                        // Do not fall back to a network URL.
                    }
                }
            }
            return new WebResourceResponse("text/plain","utf-8",404,"Not Found",
                Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest request) {
            if(!request.isForMainFrame())return true;
            String url=request.getUrl().toString();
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
