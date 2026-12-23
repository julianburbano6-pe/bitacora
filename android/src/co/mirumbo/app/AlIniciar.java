package co.mirumbo.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Vuelve a programar los recordatorios después de reiniciar el teléfono. */
public class AlIniciar extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String json = c.getSharedPreferences("alarmas", Context.MODE_PRIVATE).getString("json", "[]");
        MainActivity.programar(c, json);
    }
}
