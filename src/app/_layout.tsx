import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import { useCallback, useContext, useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

import { AuthContext } from "../contexts/AuthContext";
import { AuthProvider } from "../contexts/AuthContext";

// Mengatur tampilan notifikasi ketika aplikasi sedang terbuka.
if (Platform.OS !== "web") {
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

type NotificationDestination = {
  pathname: string;
  params?: { section: string };
};

// Semua bagian admin berada di satu halaman /admin.
// Parameter section menentukan bagian yang akan dituju.
function getNotificationRoute(
  data: Record<string, unknown> | undefined,
): NotificationDestination | null {
  const screen = data?.screen;
  if (typeof screen !== "string") return null;

  const studentRoutes: Record<string, string> = {
    dashboard: "/dashboard",
    profil: "/profil",
    riwayat: "/riwayat",
    push: "/push",
    surat: "/surat",
  };

  if (studentRoutes[screen]) {
    return { pathname: studentRoutes[screen] };
  }

  // Mendukung format payload admin yang baru dan alias lama.
  if (screen === "admin") {
    const rawSection = data?.section;
    const allowedSections = ["dashboard", "mahasiswa", "rekap", "presensi", "izin"];
    const section = typeof rawSection === "string" && allowedSections.includes(rawSection)
      ? rawSection
      : "dashboard";
    return { pathname: "/admin", params: { section } };
  }

  const legacyAdminSections: Record<string, string> = {
    "admin-dashboard": "dashboard",
    "admin-mahasiswa": "mahasiswa",
    "admin-rekap": "rekap",
    "admin-izin": "izin",
  };
  const legacySection = legacyAdminSections[screen];
  if (legacySection) {
    return { pathname: "/admin", params: { section: legacySection } };
  }

  return null;
}

function NotificationListener() {
  const router = useRouter();
  const auth = useContext(AuthContext);

  const pendingRouteRef = useRef<NotificationDestination | null>(null);
  const lastNotificationIdRef = useRef<string | null>(null);
  const navigatingRef = useRef(false);

  const handleNotificationResponse = useCallback(
    (response: Notifications.NotificationResponse) => {
      const notificationId = response.notification.request.identifier;

      // Mencegah satu notifikasi diproses dua kali.
      if (lastNotificationIdRef.current === notificationId) return;
      lastNotificationIdRef.current = notificationId;

      const data = response.notification.request.content
        .data as Record<string, unknown> | undefined;
      const destination = getNotificationRoute(data);

      if (!destination) {
        console.log("[NOTIFICATION] Tujuan notifikasi tidak valid:", data);
        return;
      }

      // Simpan tujuan sampai status autentikasi diketahui.
      pendingRouteRef.current = destination;
      navigatingRef.current = false;
    },
    [],
  );

  useEffect(() => {
    if (Platform.OS === "web") return;

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener(
        handleNotificationResponse,
      );

    // Menangani aplikasi yang dibuka melalui notifikasi (cold start).
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) handleNotificationResponse(response);
      })
      .catch((error) => {
        console.error("[NOTIFICATION] Gagal memeriksa notifikasi terakhir:", error);
      });

    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log(
          "[NOTIFICATION] Notifikasi diterima:",
          notification.request.content,
        );
      },
    );

    const appStateSubscription = AppState.addEventListener("change", (nextState) => {
      console.log("[APP] Status aplikasi:", nextState);
    });

    return () => {
      responseSubscription.remove();
      receivedSubscription.remove();
      appStateSubscription.remove();
    };
  }, [handleNotificationResponse]);

  // Menunggu autentikasi selesai sebelum membuka tujuan notifikasi.
  useEffect(() => {
    if (!auth || auth.loading) return;

    const pendingRoute = pendingRouteRef.current;
    if (!pendingRoute || navigatingRef.current) return;

    if (!auth.session || !auth.user) {
      navigatingRef.current = true;
      router.replace("/login");
      return;
    }

    if (!auth.profile) return;

    navigatingRef.current = true;
    pendingRouteRef.current = null;
    router.replace(pendingRoute as any);
  }, [auth?.loading, auth?.session, auth?.user, auth?.profile, router]);

  return null;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <NotificationListener />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="dashboard" />
        <Stack.Screen name="profil" />
        <Stack.Screen name="riwayat" />
        <Stack.Screen name="push" />
        <Stack.Screen name="surat" />
        <Stack.Screen name="admin" />
      </Stack>
    </AuthProvider>
  );
}
