import com.android.apksig.*;
import java.io.*; import java.security.*; import java.security.cert.X509Certificate; import java.util.*;
public class Sign {
  public static void main(String[] a) throws Exception {
    if (a[0].equals("sign")) { // sign in out keystore pass alias
      KeyStore ks = KeyStore.getInstance("PKCS12"); try (InputStream i = new FileInputStream(a[3])) { ks.load(i, a[4].toCharArray()); }
      PrivateKey k = (PrivateKey) ks.getKey(a[5], a[4].toCharArray()); X509Certificate c = (X509Certificate) ks.getCertificate(a[5]);
      ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("NEKUNO", k, Collections.singletonList(c)).build();
      new ApkSigner.Builder(Collections.singletonList(sc)).setInputApk(new File(a[1])).setOutputApk(new File(a[2])).setMinSdkVersion(26)
        .setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true).setV4SigningEnabled(false).build().sign();
      System.out.println("signed " + new File(a[2]).length() + " bytes");
    } else {
      for (int i = 1; i < a.length; i++) {
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[i])).build().verify();
        StringBuilder cert = new StringBuilder();
        for (X509Certificate c : r.getSignerCertificates()) for (byte b : MessageDigest.getInstance("SHA-256").digest(c.getEncoded())) cert.append(String.format("%02x", b));
        System.out.println(a[i] + ": verified=" + r.isVerified() + " v2=" + r.isVerifiedUsingV2Scheme() + " v3=" + r.isVerifiedUsingV3Scheme() + " cert=" + cert.substring(0, Math.min(16, cert.length())) + " errors=" + r.getErrors() + " warnings=" + r.getWarnings().size());
        for (ApkVerifier.IssueWithParams w : r.getWarnings()) System.out.println("  warn " + w);
        if (!r.isVerified()) System.exit(1);
      }
    }
  }
}
