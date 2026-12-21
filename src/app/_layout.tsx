import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { AuthProvider } from "../contexts/AuthContext";

// Mengatur tampilan notifikasi ketika aplikasi sedang terbuka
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

// Menentukan halaman berdasarkan payload notifikasi
function getNotificationRoute(data: Record<string, any>) {
  const screen = data?.screen;

  const allowedRoutes: Record<string, string> = {
    dashboard: "/dashboard",
    profil: "/profil",
    riwayat: "/riwayat",
    push: "/push",
    surat: "/surat",
  };

  if (typeof screen !== "string") return null;

  return allowedRoutes[screen] ?? null;
}

function NotificationListener() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === "web") return;

    let isMounted = true;

    // Mencegah navigasi dilakukan berulang
    let lastNotificationId: string | null = null;

    const handleNotificationResponse = (
      response: Notifications.NotificationResponse,
    ) => {
      if (!isMounted) return;

      const notificationId = response.notification.request.identifier;

      if (lastNotificationId === notificationId) return;
      lastNotificationId = notificationId;

      const data = response.notification.request.content.data as Record<
        string,
        any
      >;

      const route = getNotificationRoute(data);

      if (route) {
        router.push(route as any);
      } else {
        console.log(
          "Payload notifikasi tidak memiliki tujuan yang valid:",
          data,
        );
      }
    };

    // 1. Mendeteksi notifikasi yang diterima saat aplikasi terbuka
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log("Notifikasi diterima:", notification.request.content);
      },
    );

    // 2. Mendeteksi ketika pengguna mengeklik notifikasi
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener(
        handleNotificationResponse,
      );

    // 3. Menangani cold start
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          handleNotificationResponse(response);
        }
      })
      .catch((error) => {
        console.error("Gagal memeriksa notifikasi terakhir:", error);
      });

    // 4. Mencatat perubahan status aplikasi
    const appStateSubscription = AppState.addEventListener(
      "change",
      (nextState) => {
        console.log("Status aplikasi:", nextState);
      },
    );

    return () => {
      isMounted = false;
      receivedSubscription.remove();
      responseSubscription.remove();
      appStateSubscription.remove();
    };
  }, [router]);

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
