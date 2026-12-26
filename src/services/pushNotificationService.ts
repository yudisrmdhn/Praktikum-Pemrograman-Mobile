
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "../services/supabase";

export async function registerPushToken(): Promise<string> {
  // 1. Pastikan aplikasi berjalan di Android atau iOS
  if (Platform.OS === "web") {
    throw new Error(
      "Pendaftaran Expo Push Token hanya tersedia pada Android dan iOS."
    );
  }

  // 2. Periksa sesi login pengguna
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError) {
    throw sessionError;
  }

  const userId = sessionData.session?.user?.id;

  if (!userId) {
    throw new Error(
      "Sesi login tidak ditemukan. Silakan login kembali."
    );
  }

  // 3. Periksa dan minta izin notifikasi
  let permission = await Notifications.getPermissionsAsync();

  if (permission.status !== "granted") {
    permission = await Notifications.requestPermissionsAsync();
  }

  if (permission.status !== "granted") {
    throw new Error("Izin notifikasi tidak diberikan.");
  }

  // 4. Ambil EAS Project ID
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    throw new Error(
      "EAS Project ID tidak ditemukan pada konfigurasi aplikasi."
    );
  }

  // 5. Ambil Expo Push Token terbaru dari perangkat
  const tokenResponse =
    await Notifications.getExpoPushTokenAsync({
      projectId,
    });

  const token = tokenResponse.data;

  if (!token) {
    throw new Error(
      "Expo gagal menghasilkan Push Token."
    );
  }

  // 6. Simpan atau perbarui token di Supabase
  // Menggunakan expo_push_token sebagai conflict target
  // karena kolom tersebut memiliki UNIQUE constraint.
  const { error: upsertError } = await supabase
    .from("push_tokens")
    .upsert(
      {
        user_id: userId,
        expo_push_token: token,
        device_type: Platform.OS,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "expo_push_token",
      }
    );

  if (upsertError) {
    throw new Error(
      `Gagal menyimpan token ke Supabase: ${upsertError.message}`
    );
  }

  // 7. Kembalikan token agar bisa ditampilkan dan disalin
  return token;
}
