package app.nekuno;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/**
 * Turns this phone into a tiny website for everyone on the same Wi-Fi or hotspot. It offers the app for Android, and the
 * same app as a page for iPhones, laptops and anything else with a browser. Those pages stay connected to this phone.
 */
final class ApkServer {
    /** Where the pages come from: the files packed inside the app. */
    interface Files { InputStream open(String path) throws IOException; }
    private static final int GUESTS = 16;
    private final ServerSocket server; private final ExecutorService pool = Executors.newCachedThreadPool(r -> { Thread t = new Thread(r, "guest"); t.setDaemon(true); return t; }); private volatile byte[] apk; private volatile String from, code; private volatile boolean on = true;
    private final Files files; private final LanMesh.Listener ears; private final Map<String, Visitor> guests = new ConcurrentHashMap<>(); private final Semaphore room = new Semaphore(48);

    ApkServer(byte[] apk, String from, int port) throws IOException { this(apk, from, "", port, null, null); }
    ApkServer(byte[] apk, String from, String code, int port, Files files, LanMesh.Listener ears) throws IOException {
        this.files = files; this.ears = ears; offer(apk, from, code); ServerSocket s; try { s = new ServerSocket(port); } catch (IOException busy) { s = new ServerSocket(0); }
        server = s; Thread t = new Thread(this::loop, "apk-server"); t.setDaemon(true); t.start();
    }
    /** What the next guest finds. People who are already here are not disturbed. */
    void offer(byte[] apk, String from, String code) { this.apk = apk; this.from = from; this.code = code == null ? "" : code.replaceAll("[^A-Za-z0-9_-]", ""); }
    int port() { return server.getLocalPort(); }
    int size() { return guests.size(); }
    void send(String id, byte[] d) { Visitor v = guests.get(id); if (v != null) v.send(d); }
    void close(String id) { Visitor v = guests.get(id); if (v != null) v.close(); }
    void stop() { on = false; try { server.close(); } catch (IOException ignored) { } for (Visitor v : guests.values()) v.close(); pool.shutdownNow(); }

    private void loop() { while (on) try { final Socket s = server.accept(); if (!room.tryAcquire()) { s.close(); continue; } pool.execute(() -> { try { serve(s); } finally { room.release(); } }); } catch (IOException | RejectedExecutionException e) { if (!on) return; } }

    private void serve(Socket s) {
        try (Socket c = s) {
            c.setSoTimeout(15000); InputStream r = new BufferedInputStream(c.getInputStream(), 16384);
            String first = line(r); if (first == null) return; long from = 0, to = -1; String h; int n = 0; Map<String, String> head_ = new HashMap<>();
            while ((h = line(r)) != null && !h.isEmpty() && n++ < 60) { int at = h.indexOf(':'); if (at > 0) head_.put(h.substring(0, at).trim().toLowerCase(Locale.ROOT), h.substring(at + 1).trim()); if (h.toLowerCase(Locale.ROOT).startsWith("range: bytes=")) { String[] q = h.substring(13).split(",")[0].split("-", 2); try { if (!q[0].isEmpty()) { from = Long.parseLong(q[0].trim()); if (q.length > 1 && !q[1].trim().isEmpty()) to = Long.parseLong(q[1].trim()); } } catch (NumberFormatException ignored) { from = 0; } } }
            String[] p = first.split(" "); boolean head = p[0].equals("HEAD"); OutputStream o = new BufferedOutputStream(c.getOutputStream(), 65536);
            if (!head && !p[0].equals("GET")) { send(o, "405 Method Not Allowed", "text/plain", "", new byte[0], false); return; }
            String path = p.length > 1 ? p[1].split("\\?")[0] : "/";
            if (path.equals("/mesh") && ears != null && "websocket".equalsIgnoreCase(head_.get("upgrade")) && head_.get("sec-websocket-key") != null) {
                String origin = head_.get("origin"), host = head_.get("host"); if (guests.size() >= GUESTS || (origin != null && !origin.equals("http://" + host))) { send(o, "403 Forbidden", "text/plain", "", new byte[0], false); return; } // only pages this phone served may talk to it
                byte[] rnd = new byte[8]; new java.security.SecureRandom().nextBytes(rnd); StringBuilder id = new StringBuilder("w"); for (byte b : rnd) id.append(String.format("%02x", b)); Visitor v = new Visitor(id.toString(), c, r, c.getOutputStream(), ears); guests.put(v.id, v); try { v.stay(head_.get("sec-websocket-key")); } finally { guests.remove(v.id); }
            } else if (path.equals("/nekuno.apk")) {
                int a = (int) Math.max(0, Math.min(from, apk.length)), b = to < 0 ? apk.length : (int) Math.min(to + 1, apk.length); boolean part = a > 0 || b < apk.length;
                send(o, part ? "206 Partial Content" : "200 OK", "application/vnd.android.package-archive", "Content-Disposition: attachment; filename=\"nekuno.apk\"\r\nAccept-Ranges: bytes\r\n" + (part ? "Content-Range: bytes " + a + "-" + (b - 1) + "/" + apk.length + "\r\n" : ""), Arrays.copyOfRange(apk, a, Math.max(a, b)), head);
            } else if (path.equals("/")) send(o, "200 OK", "text/html; charset=utf-8", "Cache-Control: no-store\r\n", page(this.from, apk.length, files == null ? null : code, head_.get("user-agent"), Say.accepts(head_.get("accept-language"))).getBytes(StandardCharsets.UTF_8), head);
            else if (files != null && (path.equals("/app") || path.equals("/app/"))) send(o, "302 Found", "text/plain", "Location: /app/index.html\r\n", new byte[0], head);
            else if (files != null && path.startsWith("/app/") && path.matches("/app/[A-Za-z0-9_./-]+") && !path.contains("..")) { byte[] b; try (InputStream i = files.open("www" + path.substring(4))) { ByteArrayOutputStream all = new ByteArrayOutputStream(); byte[] z = new byte[16384]; int k; while ((k = i.read(z)) > 0) all.write(z, 0, k); b = all.toByteArray(); } catch (IOException missing) { send(o, "404 Not Found", "text/plain", "", new byte[0], head); return; } send(o, "200 OK", type(path), "Cache-Control: no-cache\r\n", b, head); }
            else send(o, "404 Not Found", "text/plain", "", new byte[0], head);
        } catch (IOException ignored) { }
    }
    private static void send(OutputStream o, String status, String type, String extra, byte[] body, boolean head) throws IOException {
        o.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\nConnection: close\r\n" + extra + "\r\n").getBytes(StandardCharsets.ISO_8859_1)); if (!head) o.write(body); o.flush();
    }
    private static String line(InputStream i) throws IOException { StringBuilder b = new StringBuilder(); int c; while ((c = i.read()) >= 0 && c != '\n') { if (c != '\r') b.append((char) c); if (b.length() > 8192) throw new IOException("too long"); } return c < 0 && b.length() == 0 ? null : b.toString(); }
    static String type(String p) { String e = p.substring(p.lastIndexOf('.') + 1); return e.equals("html") ? "text/html; charset=utf-8" : e.equals("js") ? "text/javascript; charset=utf-8" : e.equals("css") ? "text/css; charset=utf-8" : e.equals("woff2") ? "font/woff2" : e.equals("png") ? "image/png" : e.equals("txt") ? "text/plain; charset=utf-8" : "application/octet-stream"; }
    static String esc(String s) { return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;"); }
    /** The first thing a guest sees. code is null when this phone can only hand out the Android app. */
    static String page(String from, int size, String code, String agent, String l) {
        String who = from == null || from.trim().isEmpty() ? Say.t(l, "Someone") : esc(from.trim()), mb = String.format(Locale.US, "%.1f", size / 1048576.0); boolean android = agent == null || agent.contains("Android"), web = code != null;
        String open = web ? "<a href='/app/index.html" + (code.isEmpty() ? "" : "#" + code) + "'>" + Say.t(l, "Open it right here") + "</a>" : "", get = android || !web ? "<a class='" + (web ? "g" : "") + "' href='/nekuno.apk' download>" + Say.t(l, web ? "Install the app" : "Download") + " (" + mb + " MB)</a>" : "";
        return "<!doctype html><html lang=" + (l.equals("zh") ? "zh-Hans" : l) + "><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>Nek.uno</title><style>body{margin:0;min-height:100vh;background:#07211F;color:#FFF2D8;font:18px/1.45 system-ui,sans-serif;display:flex;align-items:center;justify-content:center}main{padding:28px;max-width:420px}h1{font-size:34px;line-height:1.1;margin:18px 0 10px}a{display:block;text-align:center;background:#FFB52E;color:#2A1400;font-weight:800;font-size:20px;padding:18px;border-radius:26px 7px;text-decoration:none;margin:22px 0 14px}a.g{background:none;color:#FFF2D8;box-shadow:inset 0 0 0 2px rgba(255,242,216,.35);margin:0 0 22px}p{opacity:.8}.l{width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,#FDFFD9,#F1FF8C 30%,rgba(255,181,46,.45) 55%,transparent 72%);animation:b 2.4s infinite}@keyframes b{50%{transform:scale(1.2)}}</style><main><div class=l></div><h1>" + Say.t(l, "# is giving you Nek.uno.").replace("#", who) + "</h1><p>" + Say.t(l, "Fireflies find their own kind in the dark by answering each other. No account, no company. For adults.") + "</p>" + open + get + "<p>" + (web ? Say.t(l, "It comes straight from the phone next to you, without the internet.") + " " + Say.t(l, android ? "If you install it, Android asks once whether your browser may do that." : "Nothing to install.") : Say.t(l, "It comes straight from the phone next to you, without the internet.") + " " + Say.t(l, "When Android asks, allow your browser to install apps, then open the file.")) + "</p></main></html>";
    }

    /** Addresses a phone nearby can reach. Hotspot and Wi-Fi first, never the mobile network. */
    static List<String> addresses() {
        List<String> hot = new ArrayList<>(), rest = new ArrayList<>();
        try { for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) { String n = i.getName().toLowerCase(Locale.ROOT); if (!i.isUp() || i.isLoopback() || n.startsWith("rmnet") || n.startsWith("ccmni") || n.startsWith("tun") || n.startsWith("ppp") || n.startsWith("dummy") || n.startsWith("v4-") || n.startsWith("clat")) continue; for (InetAddress a : Collections.list(i.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) (n.startsWith("ap") || n.startsWith("swlan") || n.startsWith("softap") || a.getHostAddress().endsWith(".1") ? hot : rest).add(a.getHostAddress()); } } catch (SocketException ignored) { }
        hot.addAll(rest); return hot;
    }
}
