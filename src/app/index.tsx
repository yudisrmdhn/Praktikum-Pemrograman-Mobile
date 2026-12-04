import { useContext } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { AuthContext } from "../contexts/AuthContext";

export default function Index() {
  const auth = useContext(AuthContext);

  if (!auth) return null;

  const { session, role, loading } = auth;

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  if (role === "admin") {
    return <Redirect href="/dashboard" />;
  }

  if (role === "mahasiswa") {
    return <Redirect href="/dashboard" />;
  }

  return <Redirect href="/login" />;
}