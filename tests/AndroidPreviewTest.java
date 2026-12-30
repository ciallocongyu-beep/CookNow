package org.youshachi.cooknow;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.net.Uri;
import android.content.Intent;
import java.util.Collections;
import java.util.Map;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;
import org.robolectric.Robolectric;
import org.robolectric.Shadows;
import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=35, manifest=Config.NONE)
public class AndroidPreviewTest {
    private WebResourceRequest request(String url,boolean gesture) {
        return new WebResourceRequest(){
          public Uri getUrl(){return Uri.parse(url);}
          public boolean isForMainFrame(){return true;}
          public boolean isRedirect(){return false;}
          public boolean hasGesture(){return gesture;}
          public String getMethod(){return "GET";}
          public Map<String,String> getRequestHeaders(){return Collections.emptyMap();}
        };
    }
    @Test public void urls(){
        assertTrue(MainActivity.isVideo("https://www.bilibili.com/video/BV1pKCgB3E8m/"));
        assertTrue(MainActivity.isVideo("https://www.bilibili.com/video/BV1pKCgB3E8m/?t=316"));
        assertFalse(MainActivity.isVideo("https://example.org/"));
        assertFalse(MainActivity.isVideo("http://www.bilibili.com/video/BV1pKCgB3E8m/"));
    }
    @Test public void references(){
        assertTrue(MainActivity.isReference("https://github.com/Anduin2017/HowToCook/blob/7263e6ed9a0defd0227151532afbd09a5cffa458/dishes/vegetable_dish/%E8%A5%BF%E7%BA%A2.md"));
        assertTrue(MainActivity.isReference("https://home.meishichina.com/recipe-123.html"));
        assertTrue(MainActivity.isReference("https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures"));
        assertFalse(MainActivity.isReference("https://home.meishichina.com/"));
        assertFalse(MainActivity.isReference("https://home.meishichina.com.example.org/recipe-123.html"));
        assertFalse(MainActivity.isReference("https://github.com/Anduin2017/HowToCook/issues/1"));
    }
    @Test public void startsWithOfflineShell() throws Exception {
        try(var controller=Robolectric.buildActivity(MainActivity.class).setup()){
            MainActivity a=controller.get();
            var f=MainActivity.class.getDeclaredField("view");
            f.setAccessible(true);
            WebView web=(WebView)f.get(a);
            assertEquals(MainActivity.ROOT+"index.html",Shadows.shadowOf(web).getLastLoadedUrl());
            assertTrue(web.getSettings().getJavaScriptEnabled());
            assertTrue(web.getSettings().getUserAgentString().contains("CookNowAndroid/"));
            assertTrue(web.getSettings().getDomStorageEnabled());
            assertFalse(web.getSettings().getAllowFileAccess());
            assertTrue(web.getSettings().getBlockNetworkLoads());
            assertTrue(web.getSettings().getLoadsImagesAutomatically());
            var client=web.getWebViewClient();
            assertEquals(404,client.shouldInterceptRequest(web,request("https://example.org/test",false)).getStatusCode());
            assertTrue(client.shouldOverrideUrlLoading(web,request("cooknow://theme/dark",false)));
            assertEquals(MainActivity.DARK_PAPER, ((android.graphics.drawable.ColorDrawable)
                ((android.view.View)web.getParent()).getBackground()).getColor());
            assertTrue(a.getPreferences(0).getBoolean("dark",false));
            assertTrue(client.shouldOverrideUrlLoading(web,request("cooknow://theme/light",false)));
            assertEquals(MainActivity.LIGHT_PAPER, ((android.graphics.drawable.ColorDrawable)
                ((android.view.View)web.getParent()).getBackground()).getColor());
            assertFalse(a.getPreferences(0).getBoolean("dark",true));
            assertEquals(404,client.shouldInterceptRequest(web,request(MainActivity.ROOT+"art/food.png",false)).getStatusCode());
            assertTrue(client.shouldOverrideUrlLoading(web,request("cooknow://screen/on",false)));
            assertTrue(web.getKeepScreenOn());
            client.shouldOverrideUrlLoading(web,request("cooknow://screen/off",false));
            assertFalse(web.getKeepScreenOn());
            String url="https://www.bilibili.com/video/BV1pKCgB3E8m/";
            client.shouldOverrideUrlLoading(web,request(url,false));
            assertNull(Shadows.shadowOf(a).getNextStartedActivity());
            client.shouldOverrideUrlLoading(web,request(url,true));
            Intent intent=Shadows.shadowOf(a).getNextStartedActivity();
            assertEquals(Intent.ACTION_VIEW,intent.getAction());
            assertEquals(url,intent.getDataString());
            String source="https://home.meishichina.com/recipe-123.html";
            client.shouldOverrideUrlLoading(web,request(source,false));
            assertNull(Shadows.shadowOf(a).getNextStartedActivity());
            client.shouldOverrideUrlLoading(web,request(source,true));
            assertEquals(source,Shadows.shadowOf(a).getNextStartedActivity().getDataString());
        }
    }
}
