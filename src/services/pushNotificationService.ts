import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "../services/supabase";

/**
 * Mendaftarkan token hanya saat fungsi ini dipanggil oleh tombol pengguna.
 * Token disimpan dengan user_id dari sesi Supabase yang sedang aktif.
 */
export async function registerPushToken(): Promise<string> {
  if (Platform.OS === "web") {
    throw new Error(
      "Pendaftaran Expo Push Token hanya tersedia pada Android dan iOS.",
    );
  }
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user?.id;
  if (!userId)
    throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");

  const permission = await Notifications.getPermissionsAsync();
  let finalStatus = permission.status;
  if (finalStatus !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }
  if (finalStatus !== "granted") {
    throw new Error("Izin notifikasi tidak diberikan.");
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId)
    throw new Error(
      "EAS Project ID tidak ditemukan pada konfigurasi aplikasi.",
    );

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const { error: upsertError } = await supabase.from("push_tokens").upsert(
    {
      user_id: userId,
      expo_push_token: token,
      device_type: Platform.OS,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "expo_push_token" },
  );
  if (upsertError) throw upsertError;
  return token;
}
