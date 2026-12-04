import { Stack, Redirect } from "expo-router";
import { useContext } from "react";
import { AuthContext } from "../../contexts/AuthContext";

export default function AdminLayout() {
  const auth = useContext(AuthContext);

  // Menunggu proses pengecekan sesi dan profil
  if (!auth || auth.loading) {
    return null;
  }

  // Jika belum login, arahkan ke halaman login
  if (!auth.session) {
    return <Redirect href="/login" />;
  }

  // Jika bukan admin, arahkan ke dashboard mahasiswa
  if (auth.role !== "admin") {
    return <Redirect href="/dashboard" />;
  }

  // Jika admin, tampilkan halaman dalam folder admin
  return <Stack screenOptions={{ headerShown: false }} />;
}