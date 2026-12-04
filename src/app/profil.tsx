import React, { useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import { AuthContext } from "../contexts/AuthContext";
import { signOut } from "../services/authServices";

const COLORS = {
  maroon: "#641E32",
  darkMaroon: "#421321",
  burgundy: "#873D52",
  cream: "#F7F1E8",
  white: "#FFFFFF",
  text: "#382D2D",
  muted: "#897B78",
  border: "#E9DDD5",
  softPink: "#EADDE0",
  red: "#B42318",
  redBg: "#FEF0EF",
};

const DRAWER_WIDTH = Math.min(
  Dimensions.get("window").width * 0.82,
  380
);

export default function Profil() {
  const router = useRouter();
  const auth = useContext(AuthContext);

  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const drawerAnimation = useRef(
    new Animated.Value(DRAWER_WIDTH)
  ).current;

  const profile = auth?.profile;
  const user = auth?.user;

  const nama =
    profile?.nama ||
    user?.user_metadata?.nama ||
    "Mahasiswa";

  const nim =
    profile?.nim ||
    user?.user_metadata?.nim ||
    "-";

  const prodi =
    profile?.prodi ||
    user?.user_metadata?.prodi ||
    "Informatika";

  const email = user?.email || "-";

  const initials = nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word: string) => word[0])
    .join("")
    .toUpperCase();

  useEffect(() => {
    if (menuOpen) {
      drawerAnimation.setValue(DRAWER_WIDTH);

      Animated.timing(drawerAnimation, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start();
    }
  }, [menuOpen, drawerAnimation]);

  const openMenu = () => setMenuOpen(true);

  const closeMenu = () => {
    Animated.timing(drawerAnimation, {
      toValue: DRAWER_WIDTH,
      duration: 250,
      useNativeDriver: true,
    }).start(() => setMenuOpen(false));
  };

  const navigateTo = (path: "/dashboard" | "/riwayat" | "/profil") => {
    closeMenu();
    router.replace(path);
  };

  const handleLogout = () => {
    closeMenu();
    setLogoutError("");
    setLogoutModalVisible(true);
  };

  const confirmLogout = async () => {
    if (logoutLoading) return;

    try {
      setLogoutLoading(true);
      setLogoutError("");

      await signOut();

      setLogoutModalVisible(false);
      router.replace("/login");
    } catch (error) {
      console.error("Logout gagal:", error);
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat keluar dari akun."
      );
    } finally {
      setLogoutLoading(false);
    }
  };

  const renderDrawer = () => (
    <Modal
      visible={menuOpen}
      transparent
      animationType="none"
      onRequestClose={closeMenu}
      statusBarTranslucent
    >
      <View style={styles.modalContainer}>
        <Pressable
          style={styles.overlay}
          onPress={closeMenu}
        />

        <Animated.View
          style={[
            styles.drawer,
            {
              width: DRAWER_WIDTH,
              transform: [{ translateX: drawerAnimation }],
            },
          ]}
        >
          <View style={styles.drawerHeader}>
            <View style={styles.drawerBrand}>
              <View style={styles.drawerLogo}>
                <Text style={styles.drawerLogoText}>A</Text>
              </View>

              <View>
                <Text style={styles.drawerBrandName}>
                  AttendUMM
                </Text>
                <Text style={styles.drawerBrandSubtitle}>
                  STUDENT PORTAL
                </Text>
              </View>
            </View>

            <Pressable
              style={styles.drawerClose}
              onPress={closeMenu}
            >
              <Text style={styles.drawerCloseText}>×</Text>
            </Pressable>
          </View>

          <View style={styles.drawerDivider} />

          <View style={styles.drawerProfile}>
            <Text style={styles.drawerProfileLabel}>
              MAHASISWA
            </Text>
            <Text style={styles.drawerProfileName}>
              {nama}
            </Text>
            <Text style={styles.drawerProfileNim}>
              {nim}
            </Text>
          </View>

          <Text style={styles.drawerSectionTitle}>
            MENU NAVIGASI
          </Text>

          <Pressable
            style={styles.drawerMenuItem}
            onPress={() => navigateTo("/dashboard")}
          >
            <Text style={styles.drawerMenuIcon}>⌂</Text>
            <Text style={styles.drawerMenuText}>
              Dashboard
            </Text>
          </Pressable>

          <Pressable
            style={styles.drawerMenuItem}
            onPress={() => navigateTo("/riwayat")}
          >
            <Text style={styles.drawerMenuIcon}>▤</Text>
            <Text style={styles.drawerMenuText}>
              Riwayat Presensi
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.drawerMenuItem,
              styles.drawerMenuActive,
            ]}
            onPress={closeMenu}
          >
            <Text style={styles.drawerMenuIcon}>◉</Text>
            <Text style={styles.drawerMenuActiveText}>
              Profil Saya
            </Text>
            <View style={styles.activeIndicator} />
          </Pressable>

          <View style={styles.drawerBottom}>
            <Pressable
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Text style={styles.logoutIcon}>↪</Text>
              <Text style={styles.logoutText}>
                Keluar dari akun
              </Text>
            </Pressable>

            <Text style={styles.drawerCopyright}>
              © 2026 AttendUMM
            </Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );

  if (!auth || auth.loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.maroon} />
        <Text style={styles.loadingText}>Memuat profil...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <LinearGradient
          colors={["#451323", "#70243B", "#8A4056"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.headerTop}>
            <View style={styles.brandContainer}>
              <View style={styles.brandLogo}>
                <Text style={styles.brandLogoText}>A</Text>
              </View>

              <View>
                <Text style={styles.brandName}>AttendUMM</Text>
                <Text style={styles.brandSubtitle}>
                  STUDENT PORTAL
                </Text>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.menuButton,
                pressed && styles.pressed,
              ]}
              onPress={openMenu}
            >
              <Text style={styles.menuIcon}>☰</Text>
            </Pressable>
          </View>

          <View style={styles.headerDivider} />

          <Text style={styles.headerEyebrow}>
            UNIVERSITAS MUHAMMADIYAH MALANG
          </Text>

          <Text style={styles.headerTitle}>
            Profil Mahasiswa
          </Text>

          <Text style={styles.headerDescription}>
            Informasi akun mahasiswa AttendUMM.
          </Text>
        </LinearGradient>

        {/* IDENTITAS MAHASISWA */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {initials || "M"}
              </Text>
            </View>

            <View style={styles.profileIdentity}>
              <Text style={styles.profileRole}>
                MAHASISWA ATTENDUMM
              </Text>

              <Text style={styles.profileName}>
                {nama}
              </Text>

              <Text style={styles.profileDescription}>
                Universitas Muhammadiyah Malang
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>
            Informasi Akun
          </Text>

          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>NIM</Text>
              <Text style={styles.infoValue}>{nim}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>
                PROGRAM STUDI
              </Text>
              <Text style={styles.infoValue}>{prodi}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>EMAIL</Text>
              <Text style={styles.infoValue}>{email}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>UNIVERSITAS</Text>
              <Text style={styles.infoValue}>
                Universitas Muhammadiyah Malang
              </Text>
            </View>
          </View>
        </View>

        {/* TENTANG APLIKASI */}
        <View style={styles.aboutCard}>
          <View style={styles.aboutHeading}>
            <View style={styles.aboutIcon}>
              <Text style={styles.aboutIconText}>A</Text>
            </View>

            <View style={styles.aboutHeadingText}>
              <Text style={styles.sectionTitle}>
                Tentang AttendUMM
              </Text>
              <Text style={styles.aboutSubtitle}>
                Sistem Presensi Mahasiswa
              </Text>
            </View>
          </View>

          <Text style={styles.aboutText}>
            AttendUMM merupakan aplikasi presensi mahasiswa
            Universitas Muhammadiyah Malang untuk melihat
            jadwal perkuliahan, melakukan presensi, dan
            memantau riwayat kehadiran secara praktis.
          </Text>

          <View style={styles.featureList}>
            <View style={styles.featureItem}>
              <Text style={styles.featureBullet}>✓</Text>
              <Text style={styles.featureText}>
                Melihat jadwal perkuliahan
              </Text>
            </View>

            <View style={styles.featureItem}>
              <Text style={styles.featureBullet}>✓</Text>
              <Text style={styles.featureText}>
                Melakukan presensi mahasiswa
              </Text>
            </View>

            <View style={styles.featureItem}>
              <Text style={styles.featureBullet}>✓</Text>
              <Text style={styles.featureText}>
                Memantau riwayat kehadiran
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={() => router.replace("/dashboard")}
        >
          <Text style={styles.backButtonText}>
            ←  Kembali ke Dashboard
          </Text>
        </Pressable>

        {/* FOOTER */}
        <View style={styles.footer}>
          <View style={styles.footerTop}>
            <Text style={styles.footerBrand}>
              AttendUMM
            </Text>

            <Text style={styles.footerUniversity}>
              Universitas Muhammadiyah Malang
            </Text>
          </View>

          <View style={styles.footerDivider} />

          <Text style={styles.footerCopyright}>
            © 2026 AttendUMM · All rights reserved
          </Text>
        </View>
      </ScrollView>

      {renderDrawer()}

      {/* LOGOUT CONFIRMATION */}
      <Modal
        visible={logoutModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!logoutLoading) setLogoutModalVisible(false);
        }}
      >
        <View style={styles.logoutOverlay}>
          <View style={styles.logoutModal}>
            <View style={styles.logoutIconContainer}>
              <Text style={styles.logoutModalIcon}>↪</Text>
            </View>

            <Text style={styles.logoutModalTitle}>
              Keluar dari AttendUMM?
            </Text>
            <Text style={styles.logoutModalDescription}>
              Apakah Anda yakin ingin mengakhiri sesi akun ini? Anda perlu
              login kembali untuk mengakses AttendUMM.
            </Text>

            {logoutError !== "" && (
              <View style={styles.logoutErrorBox}>
                <Text style={styles.logoutErrorText}>
                  {logoutError}
                </Text>
              </View>
            )}

            <View style={styles.logoutModalActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.cancelLogoutButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  setLogoutModalVisible(false);
                  setLogoutError("");
                }}
                disabled={logoutLoading}
              >
                <Text style={styles.cancelLogoutText}>Batal</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.confirmLogoutButton,
                  pressed && styles.pressed,
                  logoutLoading && styles.disabledButton,
                ]}
                onPress={confirmLogout}
                disabled={logoutLoading}
              >
                {logoutLoading ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.confirmLogoutText}>
                    Ya, Keluar
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.cream,
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.muted,
    fontSize: 15,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 40,
  },

  // HEADER
  header: {
    borderRadius: 24,
    padding: 28,
    marginBottom: 18,
    overflow: "hidden",
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  brandLogo: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.17)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandLogoText: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: "900",
  },
  brandName: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "900",
  },
  brandSubtitle: {
    color: "#EADDE0",
    fontSize: 12,
    letterSpacing: 1.6,
    fontWeight: "700",
    marginTop: 3,
  },
  menuButton: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  menuIcon: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: "700",
  },
  headerDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginVertical: 28,
  },
  headerEyebrow: {
    color: "#EADDE0",
    fontSize: 13,
    letterSpacing: 1.5,
    fontWeight: "800",
    marginBottom: 14,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: "900",
  },
  headerDescription: {
    color: "#F4E9E9",
    fontSize: 16,
    lineHeight: 24,
    marginTop: 14,
  },

  // PROFILE CARD
  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 22,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    flexWrap: "wrap",
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.softPink,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: COLORS.maroon,
    fontSize: 30,
    fontWeight: "900",
  },
  profileIdentity: {
    flex: 1,
    minWidth: 180,
  },
  profileRole: {
    color: COLORS.burgundy,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.1,
    marginBottom: 7,
  },
  profileName: {
    color: COLORS.darkMaroon,
    fontSize: 19,
    fontWeight: "900",
  },
  profileDescription: {
    color: COLORS.muted,
    fontSize: 15,
    marginTop: 5,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 24,
  },
  sectionTitle: {
    color: COLORS.darkMaroon,
    fontSize: 22,
    fontWeight: "900",
  },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 14,
    gap: 12,
  },
  infoItem: {
    width: "48%",
    flexGrow: 1,
    minWidth: 210,
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: "#FCFAF7",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F0E8E1",
  },
  infoLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 8,
  },
  infoValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },

  // ABOUT CARD
  aboutCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    padding: 24,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  aboutHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 18,
  },
  aboutIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.softPink,
    alignItems: "center",
    justifyContent: "center",
  },
  aboutIconText: {
    color: COLORS.maroon,
    fontSize: 26,
    fontWeight: "900",
  },
  aboutHeadingText: {
    flex: 1,
  },
  aboutSubtitle: {
    color: COLORS.muted,
    fontSize: 14,
    marginTop: 4,
  },
  aboutText: {
    fontSize: 15,
    lineHeight: 23,
    color: COLORS.muted,
  },
  featureList: {
    marginTop: 20,
    gap: 14,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureBullet: {
    width: 27,
    height: 27,
    borderRadius: 8,
    backgroundColor: COLORS.softPink,
    color: COLORS.maroon,
    fontSize: 15,
    textAlign: "center",
    textAlignVertical: "center",
    fontWeight: "900",
    overflow: "hidden",
  },
  featureText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "600",
  },

  // BUTTON
  backButton: {
    backgroundColor: COLORS.maroon,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  backButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  pressed: {
    opacity: 0.78,
  },
  disabledButton: {
    opacity: 0.55,
  },

  // FOOTER
  footer: {
    backgroundColor: COLORS.darkMaroon,
    borderRadius: 19,
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  footerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  footerBrand: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "900",
  },
  footerUniversity: {
    color: "#EADDE0",
    fontSize: 13,
    fontWeight: "700",
  },
  footerDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.22)",
    marginVertical: 18,
  },
  footerCopyright: {
    color: "#EADDE0",
    fontSize: 13,
    textAlign: "center",
  },

  // DRAWER
  modalContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(35, 16, 23, 0.72)",
  },
  drawer: {
    height: "100%",
    backgroundColor: COLORS.white,
    paddingHorizontal: 24,
    paddingTop: 55,
    paddingBottom: 25,
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 22,
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: -5, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  drawerBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  drawerLogo: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.maroon,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerLogoText: {
    color: COLORS.white,
    fontSize: 27,
    fontWeight: "900",
  },
  drawerBrandName: {
    color: COLORS.darkMaroon,
    fontSize: 20,
    fontWeight: "900",
  },
  drawerBrandSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    letterSpacing: 1.4,
    fontWeight: "800",
    marginTop: 3,
  },
  drawerClose: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  drawerCloseText: {
    color: COLORS.maroon,
    fontSize: 30,
    lineHeight: 34,
  },
  drawerDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginTop: 23,
    marginBottom: 24,
  },
  drawerProfile: {
    backgroundColor: COLORS.cream,
    borderRadius: 14,
    padding: 18,
    marginBottom: 28,
  },
  drawerProfileLabel: {
    color: COLORS.burgundy,
    fontSize: 12,
    letterSpacing: 1.2,
    fontWeight: "900",
  },
  drawerProfileName: {
    color: COLORS.darkMaroon,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 8,
  },
  drawerProfileNim: {
    color: COLORS.muted,
    fontSize: 14,
    marginTop: 4,
  },
  drawerSectionTitle: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  drawerMenuItem: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  drawerMenuActive: {
    backgroundColor: COLORS.cream,
  },
  drawerMenuIcon: {
    color: COLORS.burgundy,
    fontSize: 22,
    width: 34,
  },
  drawerMenuText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
  },
  drawerMenuActiveText: {
    color: COLORS.maroon,
    fontSize: 16,
    fontWeight: "900",
    flex: 1,
  },
  activeIndicator: {
    width: 4,
    height: 26,
    borderRadius: 5,
    backgroundColor: COLORS.maroon,
  },
  drawerBottom: {
    marginTop: "auto",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 17,
  },
  logoutButton: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.cream,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  logoutIcon: {
    color: COLORS.maroon,
    fontSize: 23,
    fontWeight: "800",
  },
  logoutText: {
    color: COLORS.maroon,
    fontSize: 15,
    fontWeight: "800",
  },
  drawerCopyright: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 20,
  },

  // LOGOUT MODAL
  logoutOverlay: {
    flex: 1,
    backgroundColor: "rgba(35,15,20,0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  logoutModal: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 12,
  },
  logoutIconContainer: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: COLORS.softPink,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  logoutModalIcon: {
    color: COLORS.maroon,
    fontSize: 32,
    fontWeight: "900",
  },
  logoutModalTitle: {
    color: COLORS.darkMaroon,
    fontSize: 23,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 10,
  },
  logoutModalDescription: {
    color: COLORS.muted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 24,
  },
  logoutErrorBox: {
    width: "100%",
    backgroundColor: COLORS.redBg,
    borderRadius: 11,
    padding: 13,
    marginBottom: 16,
  },
  logoutErrorText: {
    color: COLORS.red,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  logoutModalActions: {
    width: "100%",
    flexDirection: "row",
    gap: 12,
  },
  cancelLogoutButton: {
    flex: 1,
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 13,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelLogoutText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  confirmLogoutButton: {
    flex: 1,
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 13,
    backgroundColor: COLORS.maroon,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmLogoutText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
});