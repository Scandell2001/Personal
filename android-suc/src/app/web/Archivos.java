package app.web;
import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.File;

/** Entrega a otras apps (WhatsApp, Drive…) los archivos que la app genera: facturas, copias, imágenes. */
public class Archivos extends ContentProvider {
  static File carpeta(Context c) { File d = new File(c.getCacheDir(), "compartir"); d.mkdirs(); return d; }
  private File archivo(Uri u) {
    String n = new File(String.valueOf(u.getLastPathSegment())).getName();
    return new File(carpeta(getContext()), n);
  }
  @Override public boolean onCreate() { return true; }
  @Override public ParcelFileDescriptor openFile(Uri u, String modo) throws java.io.FileNotFoundException {
    return ParcelFileDescriptor.open(archivo(u), ParcelFileDescriptor.MODE_READ_ONLY);
  }
  @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
    File f = archivo(u);
    MatrixCursor c = new MatrixCursor(new String[]{"_display_name", "_size"});
    c.addRow(new Object[]{f.getName(), f.length()});
    return c;
  }
  @Override public String getType(Uri u) { return null; }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
