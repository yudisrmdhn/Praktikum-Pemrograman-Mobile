import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { supabase } from "../services/supabase";

const COLORS = {
  maroon: "#641E32",
  darkMaroon: "#421321",
  burgundy: "#873D52",
  cream: "#F7F1E8",
  white: "#FFFFFF",
  text: "#382D2D",
  muted: "#897B77",
  border: "#E8DDD7",
  softPink: "#F3E8E9",
  red: "#B42318",
  redBg: "#FEF3F2",
  green: "#287A50",
  greenBg: "#ECFDF3",
};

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
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      newErrors.email = "Format email tidak valid.";
    }

    if (!password) {
      newErrors.password = "Password wajib diisi.";
    }

    setErrors(newErrors);

    return !newErrors.email && !newErrors.password;
  }

  // LOGIN DAN PENGECEKAN ROLE
  async function handleLogin() {
    if (!validate()) return;

    setLoading(true);
    setSuccessMessage("");

    try {
      // 1. Login ke Supabase
      const { data, error } =
        await supabase.auth.signInWithPassword({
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

      // 2. Pastikan user ditemukan
      const userId = data.user?.id;

      if (!userId) {
        setErrors({
          email: "",
          password: "",
          general: "Data pengguna tidak ditemukan.",
        });

        await supabase.auth.signOut();
        return;
      }

      // 3. Ambil role dari tabel profiles
      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .single();

      // 4. Periksa apakah profil tersedia
      if (profileError || !profile) {
        setErrors({
          email: "",
          password: "",
          general:
            "Profil akun tidak ditemukan. Hubungi administrator.",
        });

        await supabase.auth.signOut();
        return;
      }

      // 5. Arahkan berdasarkan role
      setSuccessMessage(
        "Login berhasil. Mengarahkan ke halaman utama..."
      );

      if (profile.role === "admin") {
        router.replace("/admin" as any);
      } else if (profile.role === "mahasiswa") {
        router.replace("/dashboard");
      } else {
        setErrors({
          email: "",
          password: "",
          general: "Role akun tidak dikenali.",
        });

        await supabase.auth.signOut();
      }
    } catch (error) {
      console.error("Login gagal:", error);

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
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* BRAND */}
          <View style={styles.brandSection}>
            <View style={styles.logoOuter}>
              <View style={styles.logoInner}>
                <Text style={styles.logoText}>A</Text>
              </View>
            </View>

            <Text style={styles.brandName}>AttendUMM</Text>

            <Text style={styles.brandSubtitle}>
              SMART ATTENDANCE SYSTEM
            </Text>

            <View style={styles.brandLine} />

            <Text style={styles.brandDescription}>
              Sistem Presensi Digital{"\n"}
              Mahasiswa Universitas Muhammadiyah Malang
            </Text>
          </View>

          {/* LOGIN CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.welcomeTitle}>
                Selamat Datang
              </Text>

              <Text style={styles.welcomeDescription}>
                Masuk ke akun Anda untuk mengakses AttendUMM.
              </Text>
            </View>

            {/* ERROR MESSAGE */}
            {errors.general !== "" && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>
                  {errors.general}
                </Text>
              </View>
            )}

            {/* SUCCESS MESSAGE */}
            {successMessage !== "" && (
              <View style={styles.successBanner}>
                <Text style={styles.successBannerText}>
                  {successMessage}
                </Text>
              </View>
            )}

            {/* EMAIL */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>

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
                placeholder="nama@email.com"
                placeholderTextColor="#AA9D97"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading && !successMessage}
                style={[
                  styles.input,
                  errors.email !== "" && styles.inputError,
                ]}
              />

              {errors.email !== "" && (
                <Text style={styles.errorText}>
                  {errors.email}
                </Text>
              )}
            </View>

            {/* PASSWORD */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>

              <View
                style={[
                  styles.passwordContainer,
                  errors.password !== "" && styles.inputError,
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
                  placeholderTextColor="#AA9D97"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  editable={!loading && !successMessage}
                  style={styles.passwordInput}
                />

                <Pressable
                  onPress={() => setShowPassword(!showPassword)}
                  disabled={loading || successMessage !== ""}
                  hitSlop={10}
                >
                  <Text style={styles.showPasswordText}>
                    {showPassword ? "Sembunyikan" : "Lihat"}
                  </Text>
                </Pressable>
              </View>

              {errors.password !== "" && (
                <Text style={styles.errorText}>
                  {errors.password}
                </Text>
              )}
            </View>

            {/* LOGIN BUTTON */}
            <Pressable
              onPress={handleLogin}
              disabled={loading || successMessage !== ""}
              style={({ pressed }) => [
                styles.loginButton,
                pressed && !loading && styles.buttonPressed,
                (loading || successMessage !== "") &&
                  styles.buttonDisabled,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.loginButtonText}>
                  MASUK KE AKUN
                </Text>
              )}
            </Pressable>

            {/* REGISTER */}
            <View style={styles.registerContainer}>
              <Text style={styles.registerText}>
                Belum memiliki akun?
              </Text>

              <Pressable
                onPress={() => router.push("/register" as any)}
                disabled={loading || successMessage !== ""}
                hitSlop={8}
              >
                <Text style={styles.registerLink}>
                  Daftar Sekarang
                </Text>
              </Pressable>
            </View>
          </View>

          {/* FOOTER */}
          <View style={styles.footer}>
            <View style={styles.footerLine} />

            <Text style={styles.footerBrand}>
              AttendUMM
            </Text>

            <Text style={styles.footerText}>
              Informatika · Universitas Muhammadiyah Malang
            </Text>

            <Text style={styles.copyright}>
              © 2026 AttendUMM. All rights reserved.
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// STYLES

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 36,
  },

  content: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },

  // BRAND
  brandSection: {
    alignItems: "center",
    marginBottom: 30,
  },

  logoOuter: {
    width: 82,
    height: 82,
    borderRadius: 26,
    backgroundColor: "#EADDE0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },

  logoInner: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: COLORS.maroon,
    justifyContent: "center",
    alignItems: "center",
  },

  logoText: {
    fontSize: 34,
    fontWeight: "800",
    color: COLORS.white,
  },

  brandName: {
    fontSize: 30,
    fontWeight: "800",
    color: COLORS.maroon,
    letterSpacing: -0.8,
  },

  brandSubtitle: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.burgundy,
    letterSpacing: 3,
    marginTop: 5,
  },

  brandLine: {
    width: 42,
    height: 3,
    borderRadius: 10,
    backgroundColor: COLORS.burgundy,
    marginTop: 17,
    marginBottom: 12,
  },

  brandDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
  },

  // CARD
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 25,
    borderWidth: 1,
    borderColor: "#EFE6E0",
    shadowColor: COLORS.darkMaroon,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.07,
    shadowRadius: 18,
    elevation: 4,
  },

  cardHeader: {
    marginBottom: 25,
  },

  welcomeTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.5,
  },

  welcomeDescription: {
    fontSize: 13,
    color: COLORS.muted,
    lineHeight: 20,
    marginTop: 7,
  },

  // INPUT
  fieldGroup: {
    marginBottom: 19,
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 9,
  },

  input: {
    height: 53,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 15,
    color: COLORS.text,
    fontSize: 14,
    backgroundColor: "#FFFEFD",
  },

  inputError: {
    borderColor: COLORS.red,
    borderWidth: 1.5,
  },

  passwordContainer: {
    height: 53,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 15,
    backgroundColor: "#FFFEFD",
  },

  passwordInput: {
    flex: 1,
    height: "100%",
    color: COLORS.text,
    fontSize: 14,
  },

  showPasswordText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.burgundy,
    marginLeft: 10,
  },

  errorText: {
    fontSize: 11,
    color: COLORS.red,
    marginTop: 7,
  },

  // BANNERS
  errorBanner: {
    backgroundColor: COLORS.redBg,
    borderWidth: 1,
    borderColor: "#FECDCA",
    borderRadius: 11,
    padding: 13,
    marginBottom: 19,
  },

  errorBannerText: {
    color: COLORS.red,
    fontSize: 12,
    lineHeight: 18,
  },

  successBanner: {
    backgroundColor: COLORS.greenBg,
    borderWidth: 1,
    borderColor: "#ABEFC6",
    borderRadius: 11,
    padding: 13,
    marginBottom: 19,
  },

  successBannerText: {
    color: COLORS.green,
    fontSize: 12,
    lineHeight: 18,
  },

  // BUTTON
  loginButton: {
    height: 54,
    backgroundColor: COLORS.maroon,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 5,
    shadowColor: COLORS.maroon,
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },

  loginButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
  },

  buttonPressed: {
    backgroundColor: COLORS.darkMaroon,
    transform: [{ scale: 0.99 }],
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  // REGISTER
  registerContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 24,
    gap: 5,
  },

  registerText: {
    color: COLORS.muted,
    fontSize: 12,
  },

  registerLink: {
    color: COLORS.maroon,
    fontSize: 12,
    fontWeight: "800",
  },

  // FOOTER
  footer: {
    alignItems: "center",
    marginTop: 30,
  },

  footerLine: {
    width: 38,
    height: 1,
    backgroundColor: "#DCCBC8",
    marginBottom: 14,
  },

  footerBrand: {
    color: COLORS.maroon,
    fontSize: 13,
    fontWeight: "800",
  },

  footerText: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
    textAlign: "center",
  },

  copyright: {
    color: "#A99B95",
    fontSize: 10,
    marginTop: 9,
  },
});