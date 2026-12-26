import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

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
import { getAttendance } from "../services/attendance";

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
  red: "#B42318",
  redBg: "#FEF0EF",
};

const DRAWER_WIDTH = Math.min(
  Dimensions.get("window").width * 0.82,
  380
);

type Attendance = {
  id: string;
  mata_kuliah: string;
  status: "Hadir" | "Izin" | "Alpha";
  created_at: string;
};

type FilterStatus = "Semua" | "Hadir" | "Izin" | "Alpha";

function SummaryItem({
  number,
  label,
  color,
}: {
  number: number;
  label: string;
  color: string;
}) {
  return (
    <View style={styles.summaryItem}>
      <Text style={[styles.summaryNumber, { color }]}>{number}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function FilterButton({
  label,
  active,
  onPress,
}: {
  label: FilterStatus;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterButton,
        active && styles.filterButtonActive,
        pressed && styles.buttonPressed,
      ]}
    >
      <Text
        style={[
          styles.filterText,
          active && styles.filterTextActive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function Riwayat() {
  const router = useRouter();
  const auth = useContext(AuthContext);

  const [menuOpen, setMenuOpen] = useState(false);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedFilter, setSelectedFilter] =
    useState<FilterStatus>("Semua");
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});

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

  const navigateTo = (
    path: "/dashboard" | "/riwayat" | "/profil"
  ) => {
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

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage("");

      const data = await getAttendance();

      setAttendance((data ?? []) as Attendance[]);
    } catch (error) {
      console.error("Gagal mengambil riwayat:", error);

      setErrorMessage(
        "Riwayat presensi gagal dimuat. Silakan coba lagi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const formatDate = (date: string) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "-";
    }

    return parsedDate.toLocaleString("id-ID", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const totalHadir = useMemo(
    () => attendance.filter((item) => item.status === "Hadir").length,
    [attendance]
  );

  const totalIzin = useMemo(
    () => attendance.filter((item) => item.status === "Izin").length,
    [attendance]
  );

  const totalAlpha = useMemo(
    () => attendance.filter((item) => item.status === "Alpha").length,
    [attendance]
  );

  const filteredAttendance = useMemo(() => {
    if (selectedFilter === "Semua") {
      return attendance;
    }

    return attendance.filter(
      (item) => item.status === selectedFilter
    );
  }, [attendance, selectedFilter]);

  const groupedAttendance = useMemo(() => {
    return filteredAttendance.reduce<Record<string, Attendance[]>>((groups, item) => {
      const courseName = item.mata_kuliah?.trim() || "Mata Kuliah Tidak Diketahui";
      if (!groups[courseName]) groups[courseName] = [];
      groups[courseName].push(item);
      return groups;
    }, {});
  }, [filteredAttendance]);

  const getStatusStyle = (status: Attendance["status"]) => {
    if (status === "Hadir") {
      return {
        backgroundColor: "#E6F1E9",
        color: "#287044",
      };
    }

    if (status === "Izin") {
      return {
        backgroundColor: "#FFF1D8",
        color: "#95651D",
      };
    }

    return {
      backgroundColor: "#FCE8E5",
      color: "#AD4036",
    };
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
            style={[
              styles.drawerMenuItem,
              styles.drawerMenuActive,
            ]}
            onPress={closeMenu}
          >
            <Text style={styles.drawerMenuIcon}>▤</Text>
            <Text style={styles.drawerMenuActiveText}>
              Riwayat Presensi
            </Text>
            <View style={styles.activeIndicator} />
          </Pressable>

          <Pressable
            style={styles.drawerMenuItem}
            onPress={() => navigateTo("/profil")}
          >
            <Text style={styles.drawerMenuIcon}>◉</Text>
            <Text style={styles.drawerMenuText}>
              Profil Saya
            </Text>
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

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageContainer}>
          {/* HEADER */}
          <LinearGradient
            colors={["#451323", "#70243B", "#8A4056"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.headerTop}>
              <View style={styles.brandContainer}>
                <View style={styles.brandLogo}>
                  <Text style={styles.brandLogoText}>A</Text>
                </View>

                <View>
                  <Text style={styles.appName}>AttendUMM</Text>
                  <Text style={styles.headerLabel}>
                    STUDENT PORTAL
                  </Text>
                </View>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.menuButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={openMenu}
              >
                <Text style={styles.menuButtonText}>☰</Text>
              </Pressable>
            </View>

            <View style={styles.headerDivider} />

            <Text style={styles.headerEyebrow}>
              UNIVERSITAS MUHAMMADIYAH MALANG
            </Text>

            <Text style={styles.title}>
              Riwayat Presensi
            </Text>

            <Text style={styles.subtitle}>
              Pantau dan lihat rekap kehadiran perkuliahan Anda.
            </Text>

            <View style={styles.heroAccent}>
              <Text style={styles.heroAccentText}>
                RIWAYAT PRESENSI
              </Text>
            </View>
          </LinearGradient>

          {/* TOTAL PRESENSI */}
          <View style={styles.totalCard}>
            <View style={styles.totalCardContent}>
              <Text style={styles.totalLabel}>
                TOTAL CATATAN PRESENSI
              </Text>

              <Text style={styles.totalNumber}>
                {attendance.length}
              </Text>

              <Text style={styles.totalDescription}>
                Seluruh data presensi yang tersimpan
              </Text>
            </View>

            <View style={styles.totalIcon}>
              <Text style={styles.totalIconText}>✓</Text>
            </View>
          </View>

          {/* RINGKASAN STATUS */}
          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>
                Ringkasan Kehadiran
              </Text>

              <Text style={styles.sectionSubtitle}>
                Berdasarkan seluruh catatan presensi
              </Text>
            </View>

            <View style={styles.summaryContainer}>
              <SummaryItem
                number={totalHadir}
                label="Hadir"
                color="#287044"
              />

              <View style={styles.summaryDivider} />

              <SummaryItem
                number={totalIzin}
                label="Izin"
                color="#95651D"
              />

              <View style={styles.summaryDivider} />

              <SummaryItem
                number={totalAlpha}
                label="Alpha"
                color="#AD4036"
              />
            </View>
          </View>

          {/* DAFTAR RIWAYAT */}
          <View style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <View style={styles.historyHeaderText}>
                <Text style={styles.sectionTitle}>
                  Daftar Riwayat
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Catatan presensi mahasiswa
                </Text>
              </View>

              <View style={styles.countBadge}>
                <Text style={styles.countText}>
                  {filteredAttendance.length} Data
                </Text>
              </View>
            </View>

            {/* FILTER */}
            {!loading && !errorMessage && (
              <View style={styles.filterContainer}>
                <FilterButton
                  label="Semua"
                  active={selectedFilter === "Semua"}
                  onPress={() => setSelectedFilter("Semua")}
                />

                <FilterButton
                  label="Hadir"
                  active={selectedFilter === "Hadir"}
                  onPress={() => setSelectedFilter("Hadir")}
                />

                <FilterButton
                  label="Izin"
                  active={selectedFilter === "Izin"}
                  onPress={() => setSelectedFilter("Izin")}
                />

                <FilterButton
                  label="Alpha"
                  active={selectedFilter === "Alpha"}
                  onPress={() => setSelectedFilter("Alpha")}
                />
              </View>
            )}

            {/* LOADING */}
            {loading ? (
              <View style={styles.stateContainer}>
                <ActivityIndicator
                  size="large"
                  color={COLORS.maroon}
                />

                <Text style={styles.stateText}>
                  Memuat riwayat presensi...
                </Text>
              </View>
            ) : errorMessage ? (
              <View style={styles.stateContainer}>
                <View style={styles.stateIcon}>
                  <Text style={styles.stateIconText}>!</Text>
                </View>

                <Text style={styles.stateTitle}>
                  Gagal Memuat Data
                </Text>

                <Text style={styles.errorText}>
                  {errorMessage}
                </Text>

                <Pressable
                  style={styles.retryButton}
                  onPress={loadHistory}
                >
                  <Text style={styles.retryButtonText}>
                    COBA LAGI
                  </Text>
                </Pressable>
              </View>
            ) : filteredAttendance.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIcon}>
                  <Text style={styles.emptyIconText}>≡</Text>
                </View>

                <Text style={styles.emptyTitle}>
                  {attendance.length === 0
                    ? "Belum Ada Riwayat"
                    : "Data Tidak Ditemukan"}
                </Text>

                <Text style={styles.emptyDescription}>
                  {attendance.length === 0
                    ? "Catatan presensi yang berhasil dilakukan akan muncul di halaman ini."
                    : `Belum ada catatan presensi dengan status ${selectedFilter}.`}
                </Text>
              </View>
            ) : (
              <View style={styles.historyList}>
                {Object.entries(groupedAttendance).map(([courseName, records]) => {
                  const isExpanded = expandedCourses[courseName] ?? false;
                  const courseHadir = records.filter((item) => item.status === "Hadir").length;
                  const courseIzin = records.filter((item) => item.status === "Izin").length;
                  const courseAlpha = records.filter((item) => item.status === "Alpha").length;

                  return (
                    <View key={courseName} style={{ marginBottom: 12 }}>
                      <Pressable
                        onPress={() =>
                          setExpandedCourses((previous) => ({
                            ...previous,
                            [courseName]: !isExpanded,
                          }))
                        }
                        style={({ pressed }) => [
                          styles.historyItem,
                          { marginBottom: 0, borderWidth: 1, borderColor: COLORS.border },
                          pressed && styles.buttonPressed,
                        ]}
                      >
                        <View style={styles.historyItemTop}>
                          <View style={styles.subjectIcon}>
                            <Text style={styles.subjectIconText}>
                              {courseName.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <View style={styles.historyInfo}>
                            <Text style={styles.subjectName}>{courseName}</Text>
                            <Text style={styles.dateText}>{records.length} catatan presensi</Text>
                            <Text style={[styles.dateText, { marginTop: 4 }]}>
                              Hadir {courseHadir} · Izin {courseIzin} · Alpha {courseAlpha}
                            </Text>
                          </View>
                          <Text style={{ color: COLORS.maroon, fontSize: 20, fontWeight: "700" }}>
                            {isExpanded ? "−" : "+"}
                          </Text>
                        </View>
                      </Pressable>

                      {isExpanded && (
                        <View style={{ paddingLeft: 12, paddingTop: 10 }}>
                          {records.map((item) => {
                            const statusStyle = getStatusStyle(item.status);
                            return (
                              <View
                                key={item.id}
                                style={[
                                  styles.historyItem,
                                  {
                                    marginBottom: 8,
                                    borderLeftWidth: 3,
                                    borderLeftColor: statusStyle.color,
                                  },
                                ]}
                              >
                                <Text style={styles.dateText}>{formatDate(item.created_at)}</Text>
                                <View style={[styles.historyBottom, { marginTop: 10 }]}>
                                  <Text style={styles.statusLabel}>Status Kehadiran</Text>
                                  <View
                                    style={[
                                      styles.statusBadge,
                                      { backgroundColor: statusStyle.backgroundColor },
                                    ]}
                                  >
                                    <Text style={[styles.statusText, { color: statusStyle.color }]}>
                                      {item.status}
                                    </Text>
                                  </View>
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}

            {/* REFRESH */}
            <Pressable
              style={({ pressed }) => [
                styles.refreshButton,
                pressed && styles.buttonPressed,
                loading && styles.disabledButton,
              ]}
              onPress={loadHistory}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.refreshButtonText}>
                  ↻  REFRESH RIWAYAT
                </Text>
              )}
            </Pressable>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => router.replace("/dashboard")}
          >
            <Text style={styles.backButtonText}>
              KEMBALI KE DASHBOARD
            </Text>
          </Pressable>

          {/* FOOTER */}
          <View style={styles.footer}>
            <Text style={styles.footerTitle}>AttendUMM</Text>

            <Text style={styles.footerText}>
              Universitas Muhammadiyah Malang
            </Text>

            <Text style={styles.footerCopyright}>
              © 2026 AttendUMM. All rights reserved.
            </Text>
          </View>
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
                  pressed && styles.buttonPressed,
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
                  pressed && styles.buttonPressed,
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
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 40,
    width: "100%",
  },
  pageContainer: {
    width: "100%",
    alignSelf: "center",
  },

  // HEADER
  hero: {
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
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandLogoText: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: "900",
  },
  appName: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "900",
  },
  headerLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.6,
    marginTop: 3,
  },
  menuButton: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  menuButtonText: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: "700",
  },
  headerDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginVertical: 24,
  },
  headerEyebrow: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    letterSpacing: 1.5,
    fontWeight: "800",
    marginBottom: 14,
  },
  title: {
    fontSize: 34,
    fontWeight: "900",
    color: COLORS.white,
  },
  subtitle: {
    fontSize: 16,
    color: "rgba(255,255,255,0.88)",
    marginTop: 14,
    lineHeight: 24,
  },
  heroAccent: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.17)",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 22,
  },
  heroAccentText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },

  // TOTAL
  totalCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 26,
  },
  totalCardContent: {
    flex: 1,
  },
  totalLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  totalNumber: {
    color: COLORS.maroon,
    fontSize: 34,
    fontWeight: "900",
    marginTop: 6,
  },
  totalDescription: {
    color: COLORS.muted,
    fontSize: 14,
    marginTop: 4,
  },
  totalIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.softPink,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  totalIconText: {
    color: COLORS.maroon,
    fontSize: 30,
    fontWeight: "900",
  },

  // SECTION
  section: {
    marginBottom: 24,
  },
  sectionHeading: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: COLORS.darkMaroon,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: COLORS.muted,
    marginTop: 5,
  },
  summaryContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
  },
  summaryNumber: {
    fontSize: 34,
    fontWeight: "900",
  },
  summaryLabel: {
    color: COLORS.muted,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    height: 44,
    backgroundColor: COLORS.border,
  },

  // CARD
  historyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    padding: 24,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    gap: 10,
  },
  historyHeaderText: {
    flex: 1,
  },
  countBadge: {
    backgroundColor: COLORS.softPink,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
  },
  countText: {
    color: COLORS.maroon,
    fontSize: 13,
    fontWeight: "900",
  },
  filterContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COLORS.cream,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterButtonActive: {
    backgroundColor: COLORS.maroon,
    borderColor: COLORS.maroon,
  },
  filterText: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: "800",
  },
  filterTextActive: {
    color: COLORS.white,
  },

  // STATES
  stateContainer: {
    alignItems: "center",
    paddingVertical: 38,
    paddingHorizontal: 15,
  },
  stateText: {
    color: COLORS.muted,
    fontSize: 15,
    marginTop: 12,
  },
  stateIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#FCE8E5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  stateIconText: {
    color: "#AD4036",
    fontSize: 28,
    fontWeight: "900",
  },
  stateTitle: {
    color: COLORS.darkMaroon,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 7,
  },
  errorText: {
    color: "#AD4036",
    textAlign: "center",
    fontSize: 15,
    lineHeight: 22,
  },
  retryButton: {
    backgroundColor: COLORS.maroon,
    borderRadius: 12,
    paddingHorizontal: 26,
    paddingVertical: 15,
    marginTop: 18,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 15,
  },
  emptyIcon: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: COLORS.softPink,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyIconText: {
    color: COLORS.maroon,
    fontSize: 32,
    fontWeight: "900",
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 7,
  },
  emptyDescription: {
    color: COLORS.muted,
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 350,
  },

  // HISTORY ITEM
  historyList: {
    gap: 14,
  },
  historyItem: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 18,
    backgroundColor: "#FFFEFC",
  },
  historyItemTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  subjectIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.softPink,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  subjectIconText: {
    color: COLORS.maroon,
    fontSize: 22,
    fontWeight: "900",
  },
  historyInfo: {
    flex: 1,
  },
  subjectName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  dateText: {
    color: COLORS.muted,
    fontSize: 14,
    marginTop: 5,
    lineHeight: 21,
  },
  historyBottom: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 16,
    paddingTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusLabel: {
    color: COLORS.muted,
    fontSize: 14,
  },
  statusBadge: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "800",
  },

  // BUTTONS
  refreshButton: {
    backgroundColor: COLORS.maroon,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  refreshButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  backButton: {
    backgroundColor: COLORS.darkMaroon,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  backButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  disabledButton: {
    opacity: 0.55,
  },

  // FOOTER
  footer: {
    alignItems: "center",
    marginTop: 26,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerTitle: {
    color: COLORS.maroon,
    fontSize: 19,
    fontWeight: "900",
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 5,
  },
  footerCopyright: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 6,
  },

  // DRAWER
  modalContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(30,10,17,0.48)",
  },
  drawer: {
    height: "100%",
    backgroundColor: COLORS.white,
    paddingHorizontal: 24,
    paddingTop: 55,
    paddingBottom: 25,
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 22,
    elevation: 15,
    shadowColor: COLORS.darkMaroon,
    shadowOffset: { width: -5, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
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
    marginVertical: 23,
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
    width: 34,
    color: COLORS.burgundy,
    fontSize: 22,
  },
  drawerMenuText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "600",
  },
  drawerMenuActiveText: {
    flex: 1,
    color: COLORS.maroon,
    fontSize: 16,
    fontWeight: "900",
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
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: COLORS.cream,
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