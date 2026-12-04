import { useRouter } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { supabase } from "../services/supabase";

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const [errors, setErrors] = useState({
    email: "",
    password: "",
    general: "",
  });

  function validate() {
    const newErrors = {
      email: "",
      password: "",
      general: "",
    };

    if (!email.trim()) {
      newErrors.email = "Email wajib diisi.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = "Format email tidak valid.";
    }

    if (!password) {
      newErrors.password = "Password wajib diisi.";
    }

    setErrors(newErrors);

    return !newErrors.email && !newErrors.password;
  }

  async function handleLogin() {
    if (!validate()) return;

    setLoading(true);
    setSuccessMessage("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        setErrors({
          email: "",
          password: "",
          general:
            "Email atau password salah. Periksa kembali data login Anda.",
        });
        return;
      }

      const metadata = data.user.user_metadata ?? {};

      setSuccessMessage(
        "Login berhasil! Mengarahkan ke dashboard..."
      );

      setTimeout(() => {
        router.replace({
          pathname: "/dashboard",
          params: {
            nama: metadata.nama ?? "",
            nim: metadata.nim ?? "",
            prodi: metadata.prodi ?? "",
          },
        } as any);
      }, 1200);
    } catch {
      setErrors({
        email: "",
        password: "",
        general:
          "Tidak dapat terhubung ke server. Periksa koneksi internet.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#F7F4EF" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 24,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <View
            style={{
              width: 76,
              height: 76,
              borderRadius: 22,
              backgroundColor: "#C62828",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontSize: 34,
                color: "white",
                fontWeight: "bold",
              }}
            >
              A
            </Text>
          </View>

          <Text
            style={{
              fontSize: 30,
              fontWeight: "bold",
              color: "#7F1D1D",
            }}
          >
            AttendUMM
          </Text>

          <Text
            style={{
              fontSize: 14,
              color: "#7A6F68",
              marginTop: 8,
            }}
          >
            Aplikasi Presensi Mahasiswa UMM
          </Text>
        </View>

        <View
          style={{
            backgroundColor: "white",
            borderRadius: 20,
            padding: 24,
          }}
        >
          <Text
            style={{
              fontSize: 24,
              fontWeight: "bold",
              color: "#3F342E",
              marginBottom: 8,
            }}
          >
            Selamat Datang!
          </Text>

          <Text style={{ color: "#7A6F68", marginBottom: 24 }}>
            Silakan login untuk melanjutkan.
          </Text>

          {/* Pesan error */}
          {errors.general !== "" && (
            <View style={errorBanner}>
              <Text style={errorBannerText}>
                ! {errors.general}
              </Text>
            </View>
          )}

          {/* Pesan berhasil */}
          {successMessage !== "" && (
            <View style={successBanner}>
              <Text style={successBannerText}>
                ✓ {successMessage}
              </Text>
            </View>
          )}

          {/* Email */}
          <Text style={labelStyle}>Email</Text>

          <TextInput
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setErrors((prev) => ({
                ...prev,
                email: "",
                general: "",
              }));
              setSuccessMessage("");
            }}
            placeholder="Masukkan email"
            placeholderTextColor="#A69B93"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading && !successMessage}
            style={[
              inputStyle,
              errors.email !== "" && inputErrorStyle,
            ]}
          />

          {errors.email !== "" && (
            <Text style={errorText}>
              ! {errors.email}
            </Text>
          )}

          {/* Password */}
          <Text style={labelStyle}>Password</Text>

          <View
            style={[
              passwordContainer,
              errors.password !== "" && inputErrorStyle,
            ]}
          >
            <TextInput
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                setErrors((prev) => ({
                  ...prev,
                  password: "",
                  general: "",
                }));
                setSuccessMessage("");
              }}
              placeholder="Masukkan password"
              placeholderTextColor="#A69B93"
              secureTextEntry={!showPassword}
              editable={!loading && !successMessage}
              style={passwordInput}
            />

            <Pressable
              onPress={() => setShowPassword(!showPassword)}
              disabled={loading || successMessage !== ""}
            >
              <Text style={showPasswordText}>
                {showPassword ? "Sembunyikan" : "Lihat"}
              </Text>
            </Pressable>
          </View>

          {errors.password !== "" && (
            <Text style={errorText}>
              ! {errors.password}
            </Text>
          )}

          {/* Tombol Login */}
          <Pressable
            onPress={handleLogin}
            disabled={loading || successMessage !== ""}
            style={{
              backgroundColor:
                loading || successMessage !== ""
                  ? "#8BAE96"
                  : "#3F7D58",
              padding: 16,
              borderRadius: 10,
              alignItems: "center",
              marginTop: 12,
            }}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={buttonText}>LOGIN</Text>
            )}
          </Pressable>

          {/* Link Register */}
          <View style={footerRow}>
            <Text style={{ color: "#7A6F68" }}>
              Belum punya akun?{" "}
            </Text>

            <Pressable
              onPress={() => router.push("/register" as any)}
              disabled={loading || successMessage !== ""}
            >
              <Text style={linkText}>Daftar</Text>
            </Pressable>
          </View>

          <Text style={footerText}>
            AttendUMM · Informatika UMM
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// STYLE

const labelStyle = {
  fontSize: 14,
  fontWeight: "bold" as const,
  color: "#4A403B",
  marginBottom: 8,
};

const inputStyle = {
  borderWidth: 1,
  borderColor: "#D8D2CC",
  borderRadius: 10,
  padding: 14,
  marginBottom: 8,
  color: "#3F342E",
};

const inputErrorStyle = {
  borderColor: "#DC2626",
  borderWidth: 1.5,
};

const passwordContainer = {
  flexDirection: "row" as const,
  alignItems: "center" as const,
  borderWidth: 1,
  borderColor: "#D8D2CC",
  borderRadius: 10,
  marginBottom: 8,
  paddingRight: 12,
};

const passwordInput = {
  flex: 1,
  padding: 14,
  color: "#3F342E",
};

const errorText = {
  color: "#DC2626",
  fontSize: 12,
  marginBottom: 14,
};

const errorBanner = {
  backgroundColor: "#FEF2F2",
  borderWidth: 1,
  borderColor: "#FECACA",
  borderRadius: 10,
  padding: 12,
  marginBottom: 20,
};

const errorBannerText = {
  color: "#B91C1C",
  fontSize: 13,
  lineHeight: 19,
};

const successBanner = {
  backgroundColor: "#ECFDF3",
  borderWidth: 1,
  borderColor: "#BBF7D0",
  borderRadius: 10,
  padding: 12,
  marginBottom: 20,
};

const successBannerText = {
  color: "#15803D",
  fontSize: 13,
  lineHeight: 19,
};

const showPasswordText = {
  color: "#3F7D58",
  fontWeight: "bold" as const,
};

const buttonText = {
  color: "white",
  fontWeight: "bold" as const,
  fontSize: 16,
};

const footerRow = {
  flexDirection: "row" as const,
  justifyContent: "center" as const,
  marginTop: 20,
};

const linkText = {
  color: "#3F7D58",
  fontWeight: "bold" as const,
};

const footerText = {
  textAlign: "center" as const,
  marginTop: 20,
  color: "#7A6F68",
  fontSize: 12,
};