import { Redirect } from "expo-router";
import { useContext } from "react";
import { ActivityIndicator, View } from "react-native";
import { AuthContext } from "../contexts/AuthContext";

export default function Index() {
  const auth = useContext(AuthContext);

  if (!auth) return null;

  const { session, role, loading } = auth;

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // Belum login: arahkan ke login
  if (!session) {
    return <Redirect href="/login" />;
  }

  // Login sebagai admin
  if (role === "admin") {
    return <Redirect href="/admin" />;
  }

  // Login sebagai mahasiswa
  if (role === "mahasiswa") {
    return <Redirect href="/dashboard" />;
  }

  // Role tidak ditemukan
  return <Redirect href="/login" />;
}
