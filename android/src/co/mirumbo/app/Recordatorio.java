package co.mirumbo.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class Recordatorio extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        mostrar(c, i.getStringExtra("texto"), i.getIntExtra("id", 1));
    }

    static void mostrar(Context c, String texto, int id) {
        MainActivity.crearCanal(c);
        Intent abrir = new Intent(c, MainActivity.class);
        abrir.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, abrir, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, MainActivity.CANAL) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notif).setContentTitle("Mi Rumbo").setContentText(texto)
            .setStyle(new Notification.BigTextStyle().bigText(texto)).setAutoCancel(true).setContentIntent(pi)
            .setColor(0xFFD4AF37);
        if (Build.VERSION.SDK_INT < 26) b.setDefaults(Notification.DEFAULT_ALL).setPriority(Notification.PRIORITY_HIGH);
        try { ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).notify(id, b.build()); } catch (SecurityException e) { /* sin permiso */ }
    }
}
