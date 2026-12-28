package app.nekuno;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/**
 * Finds other phones on the same Wi-Fi or hotspot and opens a plain pipe to each. No internet needed.
 * Everything that travels through the pipes is already encrypted and signed by the layer above.
 */
final class LanMesh {
    interface Listener { void up(String link); void message(String link, byte[] data); void down(String link); }
    static final int PORT = 47771; private static final int MAX = 1 << 20; private static final String GROUP = "239.77.67.89", HELLO = "COCUYO3";

    private final Listener ears; private final String me; private final int port; private final Map<String, Pipe> pipes = new ConcurrentHashMap<>(); private final Map<String, Long> tried = new ConcurrentHashMap<>(), heard = new ConcurrentHashMap<>();
    private volatile boolean on; private ServerSocket tcp; private MulticastSocket udp; private ExecutorService pool; private int count;

    LanMesh(Listener ears) { this(ears, PORT); }
    LanMesh(Listener ears, int port) { this.ears = ears; this.port = port; byte[] r = new byte[8]; new java.security.SecureRandom().nextBytes(r); StringBuilder s = new StringBuilder(); for (byte b : r) s.append(String.format("%02x", b)); me = s.toString(); }

    synchronized void start() throws IOException {
        if (on) return; tcp = new ServerSocket(0); udp = new MulticastSocket(null); udp.setReuseAddress(true); udp.bind(new InetSocketAddress(port)); udp.setBroadcast(true); udp.setTimeToLive(1);
        on = true; pool = Executors.newCachedThreadPool(r -> { Thread t = new Thread(r, "lan"); t.setDaemon(true); return t; }); join(); pool.execute(this::accept); pool.execute(this::listen); pool.execute(this::shout);
    }
    synchronized void stop() { if (!on) return; on = false; try { tcp.close(); } catch (IOException ignored) { } udp.close(); for (Pipe p : pipes.values()) p.close(); pipes.clear(); tried.clear(); heard.clear(); pool.shutdownNow(); }
    void send(String link, byte[] data) { Pipe p = pipes.get(link); if (p != null && data.length <= MAX) p.out.offer(data); }
    void close(String link) { Pipe p = pipes.get(link); if (p != null) p.close(); }
    int size() { return pipes.size(); }

    private static List<NetworkInterface> nets() { List<NetworkInterface> l = new ArrayList<>(); try { for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) { String n = i.getName().toLowerCase(Locale.ROOT); if (i.isUp() && !n.startsWith("rmnet") && !n.startsWith("ccmni") && !n.startsWith("tun") && !n.startsWith("ppp")) l.add(i); } } catch (SocketException ignored) { } return l; }
    private void join() { for (NetworkInterface i : nets()) try { udp.joinGroup(new InetSocketAddress(InetAddress.getByName(GROUP), port), i); } catch (IOException | RuntimeException ignored) { } }

    private void shout() { // say hello often at first, then now and then
        int n = 0; while (on) {
            byte[] b = (HELLO + "|" + me + "|" + tcp.getLocalPort()).getBytes(StandardCharsets.US_ASCII); Set<InetAddress> to = new LinkedHashSet<>();
            try { to.add(InetAddress.getByName("255.255.255.255")); to.add(InetAddress.getByName(GROUP)); } catch (UnknownHostException ignored) { }
            for (NetworkInterface i : nets()) for (InterfaceAddress a : i.getInterfaceAddresses()) if (a.getBroadcast() != null) to.add(a.getBroadcast());
            for (InetAddress a : to) try { udp.send(new DatagramPacket(b, b.length, a, port)); } catch (IOException | RuntimeException ignored) { }
            if (++n % 6 == 0) join(); try { Thread.sleep(n < 12 ? 2500 : 7000); } catch (InterruptedException e) { return; }
        }
    }
    private void listen() {
        byte[] b = new byte[256]; while (on) try {
            DatagramPacket p = new DatagramPacket(b, b.length); udp.receive(p); String[] s = new String(b, 0, p.getLength(), StandardCharsets.US_ASCII).split("\\|"); if (s.length < 3 || !s[0].equals(HELLO) || s[1].equals(me) || s[1].length() != 16) continue;
            final String id = s[1]; final int to = Integer.parseInt(s[2]); final InetAddress a = p.getAddress(); long now = System.currentTimeMillis(); Long first = heard.putIfAbsent(id, now), last = tried.get(id); if (pipes.containsKey(id) || (last != null && now - last < 9000)) continue;
            // the larger name calls first; if that did not work within a few seconds, the other side tries too
            if (me.compareTo(id) > 0 || (first != null && now - first > 8000)) { tried.put(id, now); pool.execute(() -> { try { Socket c = new Socket(); c.connect(new InetSocketAddress(a, to), 5000); open(c, true); } catch (IOException ignored) { } }); }
        } catch (IOException | RuntimeException e) { if (!on) return; }
    }
    private void accept() { while (on) try { final Socket c = tcp.accept(); pool.execute(() -> { try { open(c, false); } catch (IOException e) { try { c.close(); } catch (IOException ignored) { } } }); } catch (IOException | RejectedExecutionException e) { if (!on) return; } }

    private void open(Socket c, boolean caller) throws IOException { // swap names, keep one pipe per phone
        c.setTcpNoDelay(true); c.setKeepAlive(true); c.setSoTimeout(6000); DataOutputStream o = new DataOutputStream(new BufferedOutputStream(c.getOutputStream())); DataInputStream i = new DataInputStream(new BufferedInputStream(c.getInputStream()));
        o.write((HELLO + me).getBytes(StandardCharsets.US_ASCII)); o.flush(); byte[] h = new byte[23]; i.readFully(h); String s = new String(h, StandardCharsets.US_ASCII); if (!s.startsWith(HELLO)) { c.close(); return; }
        String id = s.substring(7); if (id.equals(me)) { c.close(); return; } Pipe p = new Pipe(id, c, i, o); if (pipes.size() >= 24 || pipes.putIfAbsent(id, p) != null) { c.close(); return; }
        c.setSoTimeout(100000); ears.up(id); pool.execute(p::write); p.read();
    }
    private final class Pipe {
        final String id; final Socket c; final DataInputStream i; final DataOutputStream o; final LinkedBlockingQueue<byte[]> out = new LinkedBlockingQueue<>(400); volatile boolean open = true;
        Pipe(String id, Socket c, DataInputStream i, DataOutputStream o) { this.id = id; this.c = c; this.i = i; this.o = o; }
        void read() { try { while (open) { int n = i.readInt(); if (n < 0 || n > MAX) break; byte[] b = new byte[n]; i.readFully(b); if (n > 0) ears.message(id, b); } } catch (IOException ignored) { } close(); }
        void write() { try { while (open) { byte[] b = out.poll(25, TimeUnit.SECONDS); if (b == null) b = new byte[0]; o.writeInt(b.length); o.write(b); if (out.isEmpty()) o.flush(); } } catch (IOException | InterruptedException ignored) { } close(); }
        void close() { if (!open) return; open = false; try { c.close(); } catch (IOException ignored) { } if (pipes.remove(id, this)) ears.down(id); tried.remove(id); heard.remove(id); }
    }
}
