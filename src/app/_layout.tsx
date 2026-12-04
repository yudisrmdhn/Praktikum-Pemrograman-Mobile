import { Stack } from "expo-router";
import { AuthProvider } from "../contexts/AuthContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Halaman Utama */}
        <Stack.Screen name="index" />

        {/* Autentikasi */}
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />

        {/* Halaman Mahasiswa */}
        <Stack.Screen name="dashboard" />
        <Stack.Screen name="profil" />
        <Stack.Screen name="riwayat" />

        {/* Halaman Admin */}
        <Stack.Screen name="admin" />
        <Stack.Screen name="admin-mahasiswa" />
        <Stack.Screen name="admin-izin" />
      </Stack>
    </AuthProvider>
  );
}