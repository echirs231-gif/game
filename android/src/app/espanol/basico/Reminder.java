package app.espanol.basico;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import java.util.Calendar;
import java.util.Random;

/** Ежедневное напоминание позаниматься. Срабатывает примерно в выбранное время. */
public class Reminder extends BroadcastReceiver {
    private static final String PREFS = "reminder";
    private static final String CHANNEL = "daily";
    private static final String[] MESSAGES = {
            "¡Hola! Пять минут испанского?",
            "Твоя серия дней ждёт — пройди урок",
            "Una frase al día: время повторить испанский",
            "¿Qué tal? Пора немного позаниматься",
            "Повтори пару слов — это займёт минуту",
    };

    public static boolean isOn(Context ctx) {
        return prefs(ctx).getBoolean("on", false);
    }

    public static int hour(Context ctx) {
        return prefs(ctx).getInt("h", 19);
    }

    public static int minute(Context ctx) {
        return prefs(ctx).getInt("m", 0);
    }

    public static void enable(Context ctx, int hour, int minute) {
        prefs(ctx).edit().putBoolean("on", true).putInt("h", hour).putInt("m", minute).apply();
        schedule(ctx);
    }

    public static void disable(Context ctx) {
        prefs(ctx).edit().putBoolean("on", false).apply();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pending(ctx));
    }

    static void schedule(Context ctx) {
        if (!isOn(ctx)) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, hour(ctx));
        c.set(Calendar.MINUTE, minute(ctx));
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis()) c.add(Calendar.DAY_OF_YEAR, 1);
        am.setInexactRepeating(AlarmManager.RTC_WAKEUP, c.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pending(ctx));
    }

    private static PendingIntent pending(Context ctx) {
        Intent i = new Intent(ctx, Reminder.class).setAction("app.espanol.basico.REMIND");
        return PendingIntent.getBroadcast(ctx, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            schedule(ctx);
            return;
        }
        if (!isOn(ctx)) return;
        if (Build.VERSION.SDK_INT >= 33
                && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Напоминание о занятиях", NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent open = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(ctx, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(ctx, CHANNEL) : new Notification.Builder(ctx);
        b.setSmallIcon(R.drawable.ic_notify)
                .setColor(0xFF2E3FD9)
                .setContentTitle("Español")
                .setContentText(MESSAGES[new Random().nextInt(MESSAGES.length)])
                .setContentIntent(tap)
                .setAutoCancel(true);
        nm.notify(1, b.build());
    }
}
