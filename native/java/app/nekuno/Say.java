package app.nekuno;
import android.content.Context;
import java.util.*;

/** The few texts Android shows by itself, in the language the person reads the app in. Everything else is translated in lang/*.txt. */
final class Say {
    private static final Map<String, String[]> T = new HashMap<>(); // English: Spanish, Chinese
    private static void add(String en, String es, String zh) { T.put(en, new String[]{es, zh}); }
    static {
        add("Letters", "Cartas", "信");
        add("Something is waiting for you", "Hay algo esperándote", "有东西在等你");
        add("One sealed letter. Open Nek.uno to read it.", "Una carta sellada. Abre Nek.uno para leerla.", "一封密封的信。打开 Nek.uno 就能读。");
        add("# sealed letters. Open Nek.uno to read them.", "# cartas selladas. Abre Nek.uno para leerlas.", "#封密封的信。打开 Nek.uno 就能读。");
        add("Listening", "Escuchando", "正在留意");
        add("Listening for letters", "Atento a tus cartas", "正在等你的信");
        add("They ring as soon as they are there.", "Suenan en cuanto llegan.", "信一到就会响。");
        add("Nek.uno # is here", "Ya tienes Nek.uno #", "Nek.uno # 装好了");
        add("Tap to go on where you were.", "Toca para seguir donde estabas.", "点一下，接着刚才的地方。");
        add("The copy could not be made.", "No se ha podido hacer la copia.", "没能做出副本。");
        add("No app can take that.", "Ninguna app puede abrir eso.", "没有应用能接收它。");
        add("The picture could not be made.", "No se ha podido hacer la foto.", "没能生成图片。");
        add("The film could not be sent.", "No se ha podido enviar la película.", "没能发送影片。");
        add("Nek.uno needs Android System WebView", "Nek.uno necesita Android System WebView", "Nek.uno 需要 Android System WebView");
        add("Install or enable \"Android System WebView\", then open Nek.uno again.", "Instala o activa «Android System WebView» y vuelve a abrir Nek.uno.", "请安装或启用“Android System WebView”，然后重新打开 Nek.uno。");
        add("Someone", "Alguien", "有人");
        add("Open it right here", "Ábrelo aquí mismo", "就在这里打开");
        add("Install the app", "Instalar la app", "安装应用");
        add("Download", "Descargar", "下载");
        add("# is giving you Nek.uno.", "# te da Nek.uno.", "#把 Nek.uno 送给你。");
        add("Fireflies find their own kind in the dark by answering each other. No account, no company. For adults.", "Las luciérnagas encuentran a las suyas en la oscuridad respondiéndose. Sin cuenta, sin empresa. Para adultos.", "萤火虫在黑暗里互相应答，找到自己的同类。没有账号，没有公司。仅限成年人。");
        add("It comes straight from the phone next to you, without the internet.", "Llega directamente del móvil que tienes al lado, sin internet.", "它直接来自你旁边的手机，不经过互联网。");
        add("If you install it, Android asks once whether your browser may do that.", "Si la instalas, Android pregunta una vez si tu navegador puede hacerlo.", "如果你要安装，Android 会问一次是否允许浏览器这样做。");
        add("Nothing to install.", "No hay que instalar nada.", "什么都不用装。");
        add("When Android asks, allow your browser to install apps, then open the file.", "Cuando Android pregunte, permite que tu navegador instale apps y abre el archivo.", "当 Android 询问时，允许浏览器安装应用，然后打开文件。");
    }
    static String known(String l) { return l != null && l.startsWith("es") ? "es" : l != null && l.startsWith("zh") ? "zh" : "en"; }
    static String lang(Context c) { String s = c.getSharedPreferences("nekuno", 0).getString("lang", ""); return known(s.isEmpty() ? Locale.getDefault().getLanguage() : s); }
    /** The first language of a browser's Accept-Language header that we have. */
    static String accepts(String header) { if (header != null) for (String p : header.toLowerCase(Locale.ROOT).split(",")) { String l = p.trim(); if (l.startsWith("en") || !known(l).equals("en")) return known(l); } return "en"; }
    static String t(String lang, String en) { String[] x = T.get(en); return x == null || lang.equals("en") ? en : x[lang.equals("es") ? 0 : 1]; }
    static String t(Context c, String en) { return t(lang(c), en); }
}
