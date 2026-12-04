import { useRouter } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { supabase } from "../services/supabase";

const COLORS = {
  maroon: "#641E32",
  darkMaroon: "#421321",
  burgundy: "#873D52",
  cream: "#F7F1E8",
  white: "#FFFFFF",
  text: "#382D2D",
  muted: "#897B75",
  border: "#E7DCD5",
  softPink: "#EADDE0",
  error: "#B42318",
  errorBg: "#FEF0EF",
  success: "#287A50",
  successBg: "#EAF5EE",
};

export default function Register() {
  const router = useRouter();

  const [nama, setNama] = useState("");
  const [nim, setNim] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [prodi, setProdi] = useState("Informatika");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [successVisible, setSuccessVisible] = useState(false);
  const [registeredName, setRegisteredName] = useState("");
  const [registeredNim, setRegisteredNim] = useState("");

  const [errors, setErrors] = useState({
    nama: "",
    nim: "",
    email: "",
    prodi: "",
    password: "",
    general: "",
  });

  function validate() {
    const newErrors = {
      nama: "",
      nim: "",
      email: "",
      prodi: "",
      password: "",
      general: "",
    };

    if (!nama.trim()) {
      newErrors.nama = "Nama lengkap wajib diisi.";
    }

    if (!nim.trim()) {
      newErrors.nim = "NIM mahasiswa wajib diisi.";
    } else if (!/^\d{12,}$/.test(nim.trim())) {
      newErrors.nim = "NIM harus minimal 12 digit angka.";
    }

    if (!email.trim()) {
      newErrors.email = "Email aktif wajib diisi.";
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      newErrors.email = "Format email tidak valid.";
    }

    if (!prodi.trim()) {
      newErrors.prodi = "Program studi wajib diisi.";
    }

    if (!password) {
      newErrors.password = "Password wajib diisi.";
    } else if (password.length < 6) {
      newErrors.password = "Password minimal 6 karakter.";
    }

    setErrors(newErrors);

    return !Object.values(newErrors).some(
      (value) => value !== ""
    );
  }

  async function handleRegister() {
    if (!validate()) return;

    setLoading(true);

    try {
      // Akun Supabase memakai email asli. NIM disimpan di metadata
      // dan dipakai saat login untuk mencari email milik akun tersebut.
      const emailLogin = email.trim().toLowerCase();

      const { error } = await supabase.auth.signUp({
        email: emailLogin,
        password,
        options: {
          data: {
            nama: nama.trim(),
            nim: nim.trim(),
            email_asli: email.trim().toLowerCase(),
            prodi: prodi.trim(),
            role: "mahasiswa",
          },
        },
      });

      if (error) {
        const message = error.message.toLowerCase();

        if (
          message.includes("already registered") ||
          message.includes("already exists") ||
          message.includes("already been registered")
        ) {
          setErrors((prev) => ({
            ...prev,
            email: "Email ini sudah terdaftar. Gunakan email lain.",
          }));
        } else if (message.includes("password")) {
          setErrors((prev) => ({
            ...prev,
            password: "Password tidak memenuhi ketentuan.",
          }));
        } else if (message.includes("rate limit")) {
          setErrors((prev) => ({
            ...prev,
            general:
              "Terlalu banyak percobaan. Coba beberapa saat lagi.",
          }));
        } else {
          setErrors((prev) => ({
            ...prev,
            general: error.message,
          }));
        }

        return;
      }

      setRegisteredName(nama.trim());
      setRegisteredNim(nim.trim());
      setSuccessVisible(true);
    } catch (error) {
      setErrors((prev) => ({
        ...prev,
        general:
          "Tidak dapat terhubung ke server. Periksa koneksi internet.",
      }));
    } finally {
      setLoading(false);
    }
  }

  function goToLogin() {
    setSuccessVisible(false);
    router.replace("/login" as any);
  }

  function clearError(field: keyof typeof errors) {
    setErrors((prev) => ({
      ...prev,
      [field]: "",
      general: "",
    }));
  }

  function renderInput({
    label,
    value,
    onChangeText,
    placeholder,
    error,
    keyboardType,
    autoCapitalize,
  }: {
    label: string;
    value: string;
    onChangeText: (value: string) => void;
    placeholder: string;
    error: string;
    keyboardType?: "default" | "number-pad" | "email-address";
    autoCapitalize?: "none" | "sentences" | "words" | "characters";
  }) {
    return (
      <View style={styles.fieldContainer}>
        <Text style={styles.label}>{label}</Text>

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.muted}
          keyboardType={keyboardType || "default"}
          autoCapitalize={autoCapitalize || "sentences"}
          style={[
            styles.input,
            error !== "" && styles.inputError,
          ]}
        />

        {error !== "" && (
          <Text style={styles.errorText}>{error}</Text>
        )}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.pageContainer}>
          {/* HEADER */}
          <View style={styles.header}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>A</Text>
            </View>

            <Text style={styles.appName}>AttendUMM</Text>

            <Text style={styles.headerSubtitle}>
              Sistem Presensi Mahasiswa
            </Text>
          </View>

          {/* FORM CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>Buat Akun</Text>

              <Text style={styles.cardSubtitle}>
                Lengkapi informasi untuk mendaftar sebagai mahasiswa.
              </Text>
            </View>

            {errors.general !== "" && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>
                  {errors.general}
                </Text>
              </View>
            )}

            {renderInput({
              label: "Nama Lengkap",
              value: nama,
              onChangeText: (value) => {
                setNama(value);
                clearError("nama");
              },
              placeholder: "Masukkan nama lengkap",
              error: errors.nama,
              autoCapitalize: "words",
            })}

            {renderInput({
              label: "NIM Mahasiswa",
              value: nim,
              onChangeText: (value) => {
                setNim(value);
                clearError("nim");
              },
              placeholder: "Masukkan NIM",
              error: errors.nim,
              keyboardType: "number-pad",
            })}

            {renderInput({
              label: "Email Aktif",
              value: email,
              onChangeText: (value) => {
                setEmail(value);
                clearError("email");
              },
              placeholder: "nama@email.com",
              error: errors.email,
              keyboardType: "email-address",
              autoCapitalize: "none",
            })}

            {renderInput({
              label: "Program Studi",
              value: prodi,
              onChangeText: (value) => {
                setProdi(value);
                clearError("prodi");
              },
              placeholder: "Masukkan program studi",
              error: errors.prodi,
            })}

            {/* PASSWORD */}
            <View style={styles.fieldContainer}>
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
                    clearError("password");
                  }}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={COLORS.muted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  style={styles.passwordInput}
                />

                <Pressable
                  onPress={() => setShowPassword(!showPassword)}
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

            {/* REGISTER BUTTON */}
            <Pressable
              onPress={handleRegister}
              disabled={loading}
              style={({ pressed }) => [
                styles.registerButton,
                pressed && !loading && styles.buttonPressed,
                loading && styles.disabledButton,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.registerButtonText}>
                  DAFTAR SEKARANG
                </Text>
              )}
            </Pressable>

            {/* LOGIN LINK */}
            <View style={styles.loginRow}>
              <Text style={styles.loginText}>
                Sudah punya akun?
              </Text>

              <Pressable
                onPress={() => router.replace("/login" as any)}
              >
                <Text style={styles.loginLink}>Login</Text>
              </Pressable>
            </View>
          </View>

          {/* FOOTER */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              AttendUMM · Universitas Muhammadiyah Malang
            </Text>

            <Text style={styles.footerCopyright}>
              © 2026 AttendUMM. All rights reserved.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* SUCCESS MODAL */}
      <Modal
        visible={successVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={goToLogin}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.successModal}>
            <View style={styles.successIconOuter}>
              <View style={styles.successIconInner}>
                <Text style={styles.successIconText}>✓</Text>
              </View>
            </View>

            <Text style={styles.successTitle}>
              Pendaftaran Berhasil
            </Text>

            <Text style={styles.successDescription}>
              Akun kamu sudah dibuat. Silakan login menggunakan NIM
              dan password yang baru saja didaftarkan.
            </Text>

            <View style={styles.successInfoBox}>
              <View style={styles.successInfoRow}>
                <Text style={styles.successInfoLabel}>NAMA</Text>
                <Text
                  style={styles.successInfoValue}
                  numberOfLines={2}
                >
                  {registeredName}
                </Text>
              </View>

              <View style={styles.successInfoDivider} />

              <View style={styles.successInfoRow}>
                <Text style={styles.successInfoLabel}>NIM</Text>
                <Text style={styles.successInfoValue}>
                  {registeredNim}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={goToLogin}
              style={({ pressed }) => [
                styles.successButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.successButtonText}>
                LANJUT KE LOGIN
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 35,
    paddingHorizontal: 20,
  },

  pageContainer: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },

  header: {
    alignItems: "center",
    marginBottom: 28,
  },

  logo: {
    width: 64,
    height: 64,
    borderRadius: 19,
    backgroundColor: COLORS.maroon,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  logoText: {
    color: COLORS.white,
    fontSize: 32,
    fontWeight: "900",
  },

  appName: {
    fontSize: 30,
    fontWeight: "900",
    color: COLORS.maroon,
    letterSpacing: 0.5,
  },

  headerSubtitle: {
    color: COLORS.muted,
    fontSize: 14,
    marginTop: 6,
  },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 25,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },

  cardHeading: {
    marginBottom: 25,
  },

  cardTitle: {
    color: COLORS.darkMaroon,
    fontSize: 25,
    fontWeight: "900",
  },

  cardSubtitle: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
  },

  fieldContainer: {
    marginBottom: 17,
  },

  label: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 8,
  },

  input: {
    minHeight: 51,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: "#FFFEFC",
  },

  inputError: {
    borderColor: COLORS.error,
    borderWidth: 1.5,
  },

  passwordContainer: {
    minHeight: 51,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingRight: 14,
    backgroundColor: "#FFFEFC",
  },

  passwordInput: {
    flex: 1,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 14,
    color: COLORS.text,
  },

  showPasswordText: {
    color: COLORS.maroon,
    fontSize: 12,
    fontWeight: "800",
  },

  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 6,
  },

  errorBanner: {
    backgroundColor: COLORS.errorBg,
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    padding: 13,
    marginBottom: 20,
  },

  errorBannerText: {
    color: COLORS.error,
    fontSize: 13,
    lineHeight: 19,
  },

  registerButton: {
    backgroundColor: COLORS.maroon,
    minHeight: 53,
    padding: 15,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },

  registerButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.6,
  },

  buttonPressed: {
    opacity: 0.82,
  },

  disabledButton: {
    opacity: 0.65,
  },

  loginRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 23,
    gap: 5,
  },

  loginText: {
    color: COLORS.muted,
    fontSize: 13,
  },

  loginLink: {
    color: COLORS.maroon,
    fontSize: 13,
    fontWeight: "900",
  },

  footer: {
    alignItems: "center",
    marginTop: 25,
  },

  footerText: {
    color: COLORS.maroon,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },

  footerCopyright: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },

  // SUCCESS MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(35,15,20,0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  successModal: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: COLORS.white,
    borderRadius: 24,
    paddingHorizontal: 28,
    paddingTop: 32,
    paddingBottom: 28,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 12,
  },

  successIconOuter: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: COLORS.successBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },

  successIconInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.success,
    alignItems: "center",
    justifyContent: "center",
  },

  successIconText: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: "900",
  },

  successTitle: {
    color: COLORS.darkMaroon,
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 10,
  },

  successDescription: {
    color: COLORS.muted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 22,
  },

  successInfoBox: {
    width: "100%",
    backgroundColor: COLORS.cream,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 18,
    paddingVertical: 6,
    marginBottom: 24,
  },

  successInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 13,
  },

  successInfoDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },

  successInfoLabel: {
    color: COLORS.burgundy,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.1,
  },

  successInfoValue: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "right",
  },

  successButton: {
    width: "100%",
    minHeight: 54,
    backgroundColor: COLORS.maroon,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },

  successButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
});