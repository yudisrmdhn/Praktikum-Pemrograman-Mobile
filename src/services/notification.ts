
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// ==========================================
// 1. KONFIGURASI NOTIFICATION HANDLER
// ==========================================

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

// ==========================================
// 2. MEMINTA IZIN NOTIFIKASI
// ==========================================

export const requestNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'web') {
    console.log('Notifikasi tidak tersedia melalui implementasi native ini.');
    return false;
  }

  try {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } =
        await Notifications.requestPermissionsAsync();

      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('Izin notifikasi tidak diberikan.');
      return false;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    return true;
  } catch (error) {
    console.error('Gagal meminta izin notifikasi:', error);
    return false;
  }
};

// ==========================================
// 3. MENGIRIM NOTIFIKASI LOKAL LANGSUNG
// ==========================================

export const sendLocalNotification = async (
  title: string,
  body: string
): Promise<void> => {
  if (Platform.OS === 'web') return;

  try {
    const permissionGranted = await requestNotificationPermission();

    if (!permissionGranted) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: null,
    });
  } catch (error) {
    console.error('Gagal mengirim notifikasi:', error);
  }
};

// ==========================================
// 4. MENJADWALKAN NOTIFIKASI SATU KALI
// ==========================================

export const scheduleLocalNotification = async (
  title: string,
  body: string,
  date: Date,
  data?: Record<string, unknown>
): Promise<string | null> => {
  if (Platform.OS === 'web') return null;

  try {
    const permissionGranted = await requestNotificationPermission();

    if (!permissionGranted) return null;

    if (date.getTime() <= Date.now()) {
      console.log('Waktu notifikasi harus berada di masa depan.');
      return null;
    }

    const notificationId =
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          data: data ?? {},
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
        },
      });

    return notificationId;
  } catch (error) {
    console.error('Gagal menjadwalkan notifikasi:', error);
    return null;
  }
};

// ==========================================
// 5. MENJADWALKAN NOTIFIKASI HARIAN
// ==========================================

export const scheduleDailyNotification = async (
  title: string,
  body: string,
  hour: number,
  minute: number,
  data?: Record<string, unknown>
): Promise<string | null> => {
  if (Platform.OS === 'web') return null;

  try {
    const permissionGranted = await requestNotificationPermission();

    if (!permissionGranted) return null;

    if (
      !Number.isInteger(hour) ||
      !Number.isInteger(minute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      console.log('Jam atau menit notifikasi tidak valid.');
      return null;
    }

    const notificationId =
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          data: data ?? {},
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });

    return notificationId;
  } catch (error) {
    console.error('Gagal menjadwalkan notifikasi harian:', error);
    return null;
  }
};

// ==========================================
// 6. MENJADWALKAN NOTIFIKASI MINGGUAN
// ==========================================

export const scheduleWeeklyNotification = async (
  title: string,
  body: string,
  weekday: number,
  hour: number,
  minute: number,
  courseId: string
): Promise<string | null> => {
  if (Platform.OS === 'web') return null;

  try {
    const permissionGranted = await requestNotificationPermission();

    if (!permissionGranted) return null;

    if (
      !Number.isInteger(weekday) ||
      weekday < 1 ||
      weekday > 7 ||
      !Number.isInteger(hour) ||
      hour < 0 ||
      hour > 23 ||
      !Number.isInteger(minute) ||
      minute < 0 ||
      minute > 59
    ) {
      console.log('Hari atau waktu notifikasi tidak valid.');
      return null;
    }

    const notificationId =
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          data: {
            courseId,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour,
          minute,
        },
      });

    return notificationId;
  } catch (error) {
    console.error('Gagal menjadwalkan notifikasi mingguan:', error);
    return null;
  }
};

// ==========================================
// 7. MEMBATALKAN NOTIFIKASI BERDASARKAN ID
// ==========================================

export const cancelLocalNotification = async (
  notificationId: string
): Promise<void> => {
  if (Platform.OS === 'web') return;

  try {
    await Notifications.cancelScheduledNotificationAsync(
      notificationId
    );
  } catch (error) {
    console.error('Gagal membatalkan notifikasi:', error);
  }
};

// ==========================================
// 8. MEMBATALKAN SEMUA NOTIFIKASI TERJADWAL
// ==========================================

export const cancelAllScheduledNotifications = async (): Promise<void> => {
  if (Platform.OS === 'web') return;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.error('Gagal membatalkan semua notifikasi:', error);
  }
};

// ==========================================
// 9. MELIHAT DAFTAR NOTIFIKASI TERJADWAL
// ==========================================

export const getScheduledNotifications = async () => {
  if (Platform.OS === 'web') return [];

  try {
    return await Notifications.getAllScheduledNotificationsAsync();
  } catch (error) {
    console.error('Gagal mengambil daftar notifikasi:', error);
    return [];
  }
};
