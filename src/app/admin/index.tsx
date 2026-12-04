import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ActivityIndicator,
  Alert,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { useRouter } from "expo-router";
import { AuthContext } from "../../contexts/AuthContext";
import { supabase } from "../../services/supabase";
import { getAttendance } from "../../services/attendance";
import { getStudents, type Student } from "../../services/api";

const C = {
  maroon: "#641E32",
  dark: "#421321",
  burgundy: "#873D52",
  cream: "#F7F1E8",
  white: "#FFFFFF",
  text: "#382D2D",
  muted: "#897B77",
  border: "#E9DED8",
  soft: "#F3E8E9",
  green: "#287A50",
  yellow: "#A87520",
  red: "#B42318",
};

type Profile = {
  id: string;
  nama: string;
  nim: string | null;
  prodi: string | null;
  role: string;
};

type Attendance = {
  id: string;
  mata_kuliah: string;
  status: "Hadir" | "Izin" | "Alpha";
  created_at: string;
};

type LeaveRequest = {
  id: string;
  user_id?: string;
  nim?: string;
  mata_kuliah?: string;
  tanggal?: string;
  jenis_izin?: string;
  alasan?: string;
  status: string;
  created_at?: string;
};

type SectionName = "mahasiswa" | "presensi" | "izin";

export default function AdminIndex() {
  const router = useRouter();
  const auth = useContext(AuthContext);
  const { width } = useWindowDimensions();

  const isDesktop = width >= 768;
  const horizontalPadding = isDesktop ? 32 : 20;
  const sidebarWidth = Math.min(width * 0.82, 380);

  // Tipe ref ScrollView yang benar
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  const sectionPositions = useRef<Record<SectionName, number>>({
    mahasiswa: 0,
    presensi: 0,
    izin: 0,
  });

  const menuTranslateX = useRef(new Animated.Value(400)).current;

  const [menuVisible, setMenuVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [students, setStudents] = useState<Profile[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  const [apiStudents, setApiStudents] = useState<Student[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiLoaded, setApiLoaded] = useState(false);
  const [showApiStudents, setShowApiStudents] = useState(false);
  const [showNotificationPanel, setShowNotificationPanel] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const adminName = auth?.profile?.nama || "Administrator";

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [profileResult, attendanceResult, leaveResult] =
        await Promise.all([
          supabase
            .from("profiles")
            .select("id, nama, nim, prodi, role")
            .eq("role", "mahasiswa")
            .order("nama", { ascending: true }),

          getAttendance(),

          supabase
            .from("leave_requests")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

      if (profileResult.error) throw profileResult.error;
      if (leaveResult.error) throw leaveResult.error;

      setStudents((profileResult.data ?? []) as Profile[]);
      setAttendance((attendanceResult ?? []) as Attendance[]);
      setLeaveRequests((leaveResult.data ?? []) as LeaveRequest[]);
    } catch (error) {
      console.error("Gagal memuat dashboard admin:", error);

      Alert.alert(
        "Gagal Memuat Data",
        error instanceof Error ? error.message : "Terjadi kesalahan."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!auth || auth.loading) return;

    if (!auth.session) {
      router.replace("/login" as any);
      return;
    }

    if (auth.role !== "admin") {
      router.replace("/dashboard" as any);
      return;
    }

    void loadData();
  }, [auth?.loading, auth?.session, auth?.role, loadData, router]);

  const openMenu = () => {
    setMenuVisible(true);
    menuTranslateX.setValue(sidebarWidth);

    requestAnimationFrame(() => {
      Animated.timing(menuTranslateX, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start();
    });
  };

  const closeMenu = () => {
    Animated.timing(menuTranslateX, {
      toValue: sidebarWidth,
      duration: 250,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setMenuVisible(false);
    });
  };

  const scrollToTop = () => {
    closeMenu();

    setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: 0,
        animated: true,
      });
    }, 280);
  };

  const scrollToSection = (section: SectionName) => {
    closeMenu();

    setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(sectionPositions.current[section] - 15, 0),
        animated: true,
      });
    }, 280);
  };

  const loadApiStudents = async () => {
    if (apiLoaded) {
      setShowApiStudents((previous) => !previous);
      return;
    }

    try {
      setApiLoading(true);

      const data = await getStudents();

      setApiStudents(data);
      setApiLoaded(true);
      setShowApiStudents(true);
    } catch (error) {
      Alert.alert(
        "Gagal Mengambil API",
        error instanceof Error
          ? error.message
          : "Tidak dapat mengambil data API."
      );
    } finally {
      setApiLoading(false);
    }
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

      const { error } = await supabase.auth.signOut();
      if (error) throw error;

      setLogoutModalVisible(false);
      router.replace("/login" as any);
    } catch (error) {
      console.error("Logout admin gagal:", error);

      setLogoutError(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat keluar dari akun."
      );
    } finally {
      setLogoutLoading(false);
    }
  };

  const updateLeaveStatus = (
    request: LeaveRequest,
    status: "Disetujui" | "Ditolak"
  ) => {
    Alert.alert(
      `${status} Pengajuan`,
      `Yakin ingin ${status.toLowerCase()} pengajuan ini?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Ya",
          onPress: async () => {
            try {
              setProcessingId(request.id);

              const { error } = await supabase
                .from("leave_requests")
                .update({ status })
                .eq("id", request.id);

              if (error) throw error;

              Alert.alert("Berhasil", `Pengajuan ${status.toLowerCase()}.`);
              await loadData();
            } catch (error) {
              Alert.alert(
                "Gagal",
                error instanceof Error
                  ? error.message
                  : "Terjadi kesalahan."
              );
            } finally {
              setProcessingId(null);
            }
          },
        },
      ]
    );
  };

  const totalHadir = attendance.filter(
    (item) => item.status === "Hadir"
  ).length;

  const totalIzin = attendance.filter(
    (item) => item.status === "Izin"
  ).length;

  const totalAlpha = attendance.filter(
    (item) => item.status === "Alpha"
  ).length;

  const pendingRequests = leaveRequests.filter(
    (item) => item.status === "Menunggu"
  ).length;

  const totalAttendance = attendance.length;

  const percentage =
    totalAttendance === 0
      ? 0
      : Math.round((totalHadir / totalAttendance) * 100);

  if (!auth || auth.loading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.maroon} />
        <Text style={styles.loadingText}>
          Memuat dashboard AttendUMM...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: horizontalPadding,
            maxWidth: 1500,
            alignSelf: "center",
            width: "100%",
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.hero}>
          <View style={styles.headerTop}>
            <View style={styles.brandRow}>
              <View style={styles.logo}>
                <Text style={styles.logoText}>A</Text>
              </View>

              <View>
                <Text style={styles.brandName}>AttendUMM</Text>
                <Text style={styles.brandCaption}>ADMIN PORTAL</Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => setShowNotificationPanel(true)}
                style={styles.notificationButton}
                accessibilityRole="button"
                accessibilityLabel="Buka pemberitahuan"
              >
                <Text style={styles.notificationBell}>🔔</Text>

                {!notificationsRead && pendingRequests > 0 && (
                  <View style={styles.notificationBadge}>
                    <Text style={styles.notificationBadgeText}>
                      {pendingRequests > 9 ? "9+" : pendingRequests}
                    </Text>
                  </View>
                )}
              </Pressable>

              <Pressable
                onPress={openMenu}
                style={styles.menuToggleButton}
                accessibilityRole="button"
                accessibilityLabel="Buka menu navigasi"
              >
                <Text style={styles.menuToggleIcon}>☰</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.heroBody}>
            <Text style={styles.heroEyebrow}>
              UNIVERSITAS MUHAMMADIYAH MALANG
            </Text>

            <Text style={styles.heroTitle}>Dashboard Admin</Text>

            <Text style={styles.heroName}>
              Selamat datang, {adminName}
            </Text>

            <Text style={styles.heroDescription}>
              Kelola data dan aktivitas presensi mahasiswa AttendUMM.
            </Text>
          </View>

          <View style={styles.heroBottom}>
            <Text style={styles.heroBottomText}>
              SISTEM PRESENSI DIGITAL INFORMATIKA UMM
            </Text>
          </View>
        </View>

        {/* NOTIFICATION DRAWER */}
        <Modal
          visible={showNotificationPanel}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setShowNotificationPanel(false)}
        >
          <View style={styles.notificationOverlay}>
            <Pressable
              style={styles.notificationBackdrop}
              onPress={() => setShowNotificationPanel(false)}
            />

            <View style={styles.notificationDrawer}>
              <View style={styles.notificationHeader}>
                <View>
                  <Text style={styles.notificationTitle}>
                    Pemberitahuan
                  </Text>
                  <Text style={styles.notificationSubtitle}>
                    Aktivitas sistem presensi
                  </Text>
                </View>

                <Pressable
                  onPress={() => setShowNotificationPanel(false)}
                  style={styles.notificationClose}
                >
                  <Text style={styles.notificationCloseText}>×</Text>
                </Pressable>
              </View>

              <Pressable
                style={styles.markAllButton}
                onPress={() => setNotificationsRead(true)}
              >
                <Text style={styles.markAllText}>
                  Tandai semua dibaca
                </Text>
              </Pressable>

              <View style={styles.notificationItem}>
                <View
                  style={[
                    styles.notificationDot,
                    { backgroundColor: C.yellow },
                  ]}
                />

                <View style={styles.notificationItemBody}>
                  <Text style={styles.notificationItemTitle}>
                    Pengajuan Izin Menunggu
                  </Text>
                  <Text style={styles.notificationMessage}>
                    {pendingRequests} pengajuan izin mahasiswa menunggu
                    keputusan Anda.
                  </Text>
                  <Text style={styles.notificationTime}>
                    Status saat ini
                  </Text>
                </View>
              </View>

              <View style={styles.notificationItem}>
                <View
                  style={[
                    styles.notificationDot,
                    { backgroundColor: C.green },
                  ]}
                />

                <View style={styles.notificationItemBody}>
                  <Text style={styles.notificationItemTitle}>
                    Data Mahasiswa
                  </Text>
                  <Text style={styles.notificationMessage}>
                    {students.length} akun mahasiswa terdaftar di sistem.
                  </Text>
                  <Text style={styles.notificationTime}>
                    Ringkasan sistem
                  </Text>
                </View>
              </View>

              <View style={styles.notificationItem}>
                <View
                  style={[
                    styles.notificationDot,
                    { backgroundColor: C.maroon },
                  ]}
                />

                <View style={styles.notificationItemBody}>
                  <Text style={styles.notificationItemTitle}>
                    Rekap Presensi
                  </Text>
                  <Text style={styles.notificationMessage}>
                    Total {totalAttendance} catatan presensi tersedia.
                  </Text>
                  <Text style={styles.notificationTime}>
                    Ringkasan sistem
                  </Text>
                </View>
              </View>

              <Text style={styles.notificationFootnote}>
                Notifikasi contoh — belum terhubung ke database.
              </Text>
            </View>
          </View>
        </Modal>

        {/* HAMBURGER MENU */}
        <Modal
          visible={menuVisible}
          transparent
          animationType="none"
          statusBarTranslucent
          onRequestClose={closeMenu}
        >
          <View style={styles.sidebarOverlay}>
            <Pressable
              style={styles.sidebarBackdrop}
              onPress={closeMenu}
            />

            <Animated.View
              style={[
                styles.sidebar,
                {
                  width: sidebarWidth,
                  transform: [{ translateX: menuTranslateX }],
                },
              ]}
            >
              <View style={styles.sidebarHeader}>
                <View style={styles.sidebarBrand}>
                  <View style={styles.sidebarLogo}>
                    <Text style={styles.sidebarLogoText}>A</Text>
                  </View>

                  <View>
                    <Text style={styles.sidebarBrandName}>
                      AttendUMM
                    </Text>
                    <Text style={styles.sidebarBrandCaption}>
                      ADMIN PORTAL
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={closeMenu}
                  style={styles.sidebarClose}
                >
                  <Text style={styles.sidebarCloseText}>×</Text>
                </Pressable>
              </View>

              <View style={styles.sidebarUser}>
                <Text style={styles.sidebarUserLabel}>
                  ADMINISTRATOR
                </Text>
                <Text style={styles.sidebarUserName}>
                  {adminName}
                </Text>
              </View>

              <Text style={styles.sidebarSectionTitle}>
                MENU NAVIGASI
              </Text>

              <Pressable
                style={styles.sidebarItem}
                onPress={scrollToTop}
              >
                <Text style={styles.sidebarItemIcon}>⌂</Text>
                <Text style={styles.sidebarItemText}>
                  Dashboard Admin
                </Text>
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => scrollToSection("mahasiswa")}
              >
                <Text style={styles.sidebarItemIcon}>♙</Text>
                <Text style={styles.sidebarItemText}>
                  Data Mahasiswa
                </Text>
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => scrollToSection("presensi")}
              >
                <Text style={styles.sidebarItemIcon}>▤</Text>
                <Text style={styles.sidebarItemText}>
                  Rekap Presensi
                </Text>
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => scrollToSection("izin")}
              >
                <Text style={styles.sidebarItemIcon}>✉</Text>
                <Text style={styles.sidebarItemText}>
                  Pengajuan Izin
                </Text>
              </Pressable>

              <View style={styles.sidebarBottom}>
                <View style={styles.sidebarDivider} />

                <Pressable
                  style={styles.sidebarLogout}
                  onPress={handleLogout}
                >
                  <Text style={styles.sidebarLogoutIcon}>↪</Text>
                  <Text style={styles.sidebarLogoutText}>
                    Keluar dari akun
                  </Text>
                </Pressable>

                <Text style={styles.sidebarCopyright}>
                  © 2026 AttendUMM
                </Text>
              </View>
            </Animated.View>
          </View>
        </Modal>

        {/* DATE */}
        <View style={styles.dateBar}>
          <Text style={styles.dateText}>
            {new Date().toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </Text>

          <Pressable onPress={loadData}>
            <Text style={styles.refreshText}>↻ Perbarui Data</Text>
          </Pressable>
        </View>

        {/* SUMMARY */}
        <SectionHeading title="Ringkasan Sistem" />

        <View style={styles.statsGrid}>
          <StatCard
            number={students.length}
            label="Mahasiswa"
            color={C.maroon}
          />
          <StatCard
            number={totalHadir}
            label="Total Hadir"
            color={C.green}
          />
          <StatCard
            number={pendingRequests}
            label="Izin Menunggu"
            color={C.yellow}
          />
          <StatCard
            number={totalAlpha}
            label="Total Alpha"
            color={C.red}
          />
        </View>

        {/* STUDENT DATA */}
        <View
          onLayout={(event) => {
            sectionPositions.current.mahasiswa =
              event.nativeEvent.layout.y;
          }}
        >
          <SectionHeading title="Data Mahasiswa" />

          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>
                Mahasiswa Terdaftar
              </Text>

              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>
                  {students.length} akun
                </Text>
              </View>
            </View>

            <Text style={styles.cardDescription}>
              Data akun mahasiswa yang tersimpan di database AttendUMM.
            </Text>

            {students.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada mahasiswa terdaftar.
              </Text>
            ) : (
              students.map((student) => (
                <View key={student.id} style={styles.studentItem}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(student.nama || "M").charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.studentInfo}>
                    <Text style={styles.studentName}>
                      {student.nama || "Tanpa Nama"}
                    </Text>
                    <Text style={styles.studentDetail}>
                      NIM: {student.nim || "-"}
                    </Text>
                    <Text style={styles.studentDetail}>
                      {student.prodi || "Program studi belum diisi"}
                    </Text>
                  </View>

                  <View style={styles.studentRoleBadge}>
                    <Text style={styles.studentRoleText}>
                      Mahasiswa
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>

        {/* ATTENDANCE */}
        <View
          onLayout={(event) => {
            sectionPositions.current.presensi =
              event.nativeEvent.layout.y;
          }}
        >
          <SectionHeading title="Rekap Presensi" />

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Ringkasan Kehadiran
            </Text>

            <Text style={styles.cardDescription}>
              Rekap berdasarkan data presensi yang berhasil diambil.
            </Text>

            <AttendanceRow
              label="Hadir"
              value={totalHadir}
              color={C.green}
            />
            <AttendanceRow
              label="Izin"
              value={totalIzin}
              color={C.yellow}
            />
            <AttendanceRow
              label="Alpha"
              value={totalAlpha}
              color={C.red}
            />

            <View style={styles.totalAttendance}>
              <Text style={styles.totalLabel}>
                Total Catatan Presensi
              </Text>
              <Text style={styles.totalValue}>
                {totalAttendance}
              </Text>
            </View>

            <View style={styles.percentageHeader}>
              <Text style={styles.percentageTitle}>
                Persentase Kehadiran
              </Text>
              <Text style={styles.percentageNumber}>
                {percentage}%
              </Text>
            </View>

            <View style={styles.progressBackground}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${percentage}%` },
                ]}
              />
            </View>
          </View>
        </View>

        {/* LEAVE REQUESTS */}
        <View
          onLayout={(event) => {
            sectionPositions.current.izin =
              event.nativeEvent.layout.y;
          }}
        >
          <SectionHeading title="Pengajuan Izin" />

          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>
                Permohonan Mahasiswa
              </Text>

              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>
                  {pendingRequests} menunggu
                </Text>
              </View>
            </View>

            <Text style={styles.cardDescription}>
              Periksa dan berikan keputusan terhadap pengajuan izin mahasiswa.
            </Text>

            {leaveRequests.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada pengajuan izin.
              </Text>
            ) : (
              leaveRequests.map((request) => (
                <View key={request.id} style={styles.requestItem}>
                  <Text style={styles.requestName}>
                    NIM: {request.nim || "-"}
                  </Text>

                  <Text style={styles.requestDetail}>
                    {request.mata_kuliah || "-"} · {request.tanggal || "-"}
                  </Text>

                  <Text style={styles.requestDetail}>
                    Jenis izin: {request.jenis_izin || "-"}
                  </Text>

                  <Text style={styles.requestReason}>
                    Alasan: {request.alasan || "-"}
                  </Text>

                  <Text
                    style={[
                      styles.requestStatus,
                      request.status === "Disetujui" && {
                        color: C.green,
                      },
                      request.status === "Ditolak" && {
                        color: C.red,
                      },
                      request.status === "Menunggu" && {
                        color: C.yellow,
                      },
                    ]}
                  >
                    Status: {request.status}
                  </Text>

                  {request.status === "Menunggu" && (
                    <View style={styles.actionRow}>
                      <Pressable
                        disabled={processingId === request.id}
                        style={[
                          styles.approveButton,
                          processingId === request.id &&
                            styles.disabledButton,
                        ]}
                        onPress={() =>
                          updateLeaveStatus(request, "Disetujui")
                        }
                      >
                        <Text style={styles.actionButtonText}>
                          {processingId === request.id
                            ? "Memproses..."
                            : "Setujui"}
                        </Text>
                      </Pressable>

                      <Pressable
                        disabled={processingId === request.id}
                        style={[
                          styles.rejectButton,
                          processingId === request.id &&
                            styles.disabledButton,
                        ]}
                        onPress={() =>
                          updateLeaveStatus(request, "Ditolak")
                        }
                      >
                        <Text style={styles.actionButtonText}>
                          Tolak
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        </View>

        {/* EXTERNAL API DROPDOWN */}
        <SectionHeading title="Data API Eksternal" />

        <View style={styles.card}>
          <Pressable
            style={styles.apiDropdownHeader}
            onPress={loadApiStudents}
            disabled={apiLoading}
          >
            <View style={styles.apiDropdownInfo}>
              <Text style={styles.cardTitle}>
                Data Pengguna JSONPlaceholder
              </Text>

              <Text style={styles.cardDescription}>
                Data contoh eksternal, terpisah dari akun mahasiswa AttendUMM.
              </Text>

              {apiLoaded && (
                <Text style={styles.apiCount}>
                  {apiStudents.length} pengguna tersedia
                </Text>
              )}
            </View>

            {apiLoading ? (
              <ActivityIndicator color={C.maroon} />
            ) : (
              <Text style={styles.dropdownIcon}>
                {showApiStudents ? "▲" : "▼"}
              </Text>
            )}
          </Pressable>

          {showApiStudents && (
            <View style={styles.apiList}>
              {apiStudents.map((student) => (
                <View key={student.id} style={styles.apiItem}>
                  <View style={styles.apiAvatar}>
                    <Text style={styles.apiAvatarText}>
                      {student.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.studentInfo}>
                    <Text style={styles.studentName}>
                      {student.name}
                    </Text>
                    <Text style={styles.studentDetail}>
                      {student.email}
                    </Text>
                  </View>
                </View>
              ))}

              {apiStudents.length === 0 && (
                <Text style={styles.emptyText}>
                  Tidak ada data API.
                </Text>
              )}
            </View>
          )}
        </View>

        {/* FOOTER */}
        <View style={styles.footer}>
          <View style={styles.footerTop}>
            <View style={styles.footerBrandRow}>
              <View style={styles.footerLogo}>
                <Text style={styles.footerLogoText}>A</Text>
              </View>

              <View>
                <Text style={styles.footerBrand}>AttendUMM</Text>
                <Text style={styles.footerDescription}>
                  Admin Portal
                </Text>
              </View>
            </View>

            <Text style={styles.footerUniversity}>
              UNIVERSITAS MUHAMMADIYAH MALANG
            </Text>
          </View>

          <View style={styles.footerDivider} />

          <Text style={styles.copyright}>
            © 2026 AttendUMM. All rights reserved.
          </Text>
        </View>
      </ScrollView>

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
        <View style={styles.logoutModalOverlay}>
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
                <Text style={styles.logoutErrorText}>{logoutError}</Text>
              </View>
            )}

            <View style={styles.logoutModalActions}>
              <Pressable
                style={styles.cancelLogoutButton}
                onPress={() => {
                  setLogoutModalVisible(false);
                  setLogoutError("");
                }}
                disabled={logoutLoading}
              >
                <Text style={styles.cancelLogoutText}>Batal</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.confirmLogoutButton,
                  logoutLoading && styles.disabledButton,
                ]}
                onPress={confirmLogout}
                disabled={logoutLoading}
              >
                {logoutLoading ? (
                  <ActivityIndicator color={C.white} size="small" />
                ) : (
                  <Text style={styles.confirmLogoutText}>Ya, Keluar</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionMark} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function StatCard({
  number,
  label,
  color,
}: {
  number: number;
  label: string;
  color: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statNumber, { color }]}>{number}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function AttendanceRow({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View style={styles.attendanceRow}>
      <Text style={styles.attendanceLabel}>{label}</Text>
      <Text style={[styles.attendanceValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.cream,
  },
  container: {
    flex: 1,
  },
  content: {
    paddingTop: 20,
    paddingBottom: 30,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: C.cream,
    gap: 12,
  },
  loadingText: {
    color: C.muted,
    fontSize: 15,
  },

  // HEADER
  hero: {
    backgroundColor: C.maroon,
    borderRadius: 20,
    padding: 25,
    marginBottom: 20,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.17)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    color: C.white,
    fontSize: 25,
    fontWeight: "900",
  },
  brandName: {
    color: C.white,
    fontSize: 21,
    fontWeight: "900",
  },
  brandCaption: {
    color: "#EADDE0",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginTop: 3,
  },
  menuToggleButton: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  menuToggleIcon: {
    color: C.white,
    fontSize: 25,
    fontWeight: "700",
  },
  heroBody: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.2)",
    marginTop: 22,
    paddingTop: 22,
  },
  heroEyebrow: {
    color: "#EADDE0",
    fontSize: 11,
    letterSpacing: 1.4,
    fontWeight: "800",
    marginBottom: 13,
  },
  heroTitle: {
    color: C.white,
    fontSize: 32,
    fontWeight: "900",
  },
  heroName: {
    color: "#F4E9E9",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 8,
  },
  heroDescription: {
    color: "#EADDE0",
    fontSize: 14,
    marginTop: 8,
    lineHeight: 21,
  },
  heroBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 25,
  },
  heroBottomText: {
    color: "#EADDE0",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },

  // DATE
  dateBar: {
    paddingVertical: 17,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dateText: {
    color: C.muted,
    fontSize: 14,
  },
  refreshText: {
    color: C.maroon,
    fontSize: 14,
    fontWeight: "800",
  },

  // SECTION
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 19,
    marginBottom: 14,
    gap: 10,
  },
  sectionMark: {
    width: 5,
    height: 25,
    backgroundColor: C.maroon,
    borderRadius: 5,
  },
  sectionTitle: {
    color: C.dark,
    fontSize: 21,
    fontWeight: "900",
  },

  // STATISTICS
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  statCard: {
    flexBasis: "46%",
    flexGrow: 1,
    minHeight: 115,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 20,
    justifyContent: "center",
  },
  statNumber: {
    fontSize: 33,
    fontWeight: "900",
  },
  statLabel: {
    color: C.muted,
    fontSize: 14,
    marginTop: 7,
  },

  // CARD
  card: {
    backgroundColor: C.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 21,
    marginBottom: 5,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  cardTitle: {
    color: C.dark,
    fontSize: 18,
    fontWeight: "900",
    flexShrink: 1,
  },
  cardDescription: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 13,
  },
  countBadge: {
    backgroundColor: C.soft,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  countBadgeText: {
    color: C.maroon,
    fontSize: 12,
    fontWeight: "800",
  },

  // STUDENTS
  studentItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 13,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: C.maroon,
    fontSize: 20,
    fontWeight: "900",
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    color: C.text,
    fontSize: 15,
    fontWeight: "800",
  },
  studentDetail: {
    color: C.muted,
    fontSize: 13,
    marginTop: 5,
  },
  studentRoleBadge: {
    backgroundColor: "#EAF5EE",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  studentRoleText: {
    color: C.green,
    fontSize: 10,
    fontWeight: "800",
  },

  // ATTENDANCE
  attendanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  attendanceLabel: {
    color: C.text,
    fontSize: 15,
  },
  attendanceValue: {
    fontSize: 17,
    fontWeight: "900",
  },
  totalAttendance: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 18,
    paddingBottom: 20,
  },
  totalLabel: {
    color: C.dark,
    fontSize: 14,
    fontWeight: "800",
  },
  totalValue: {
    color: C.maroon,
    fontSize: 19,
    fontWeight: "900",
  },
  percentageHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 12,
  },
  percentageTitle: {
    color: C.dark,
    fontSize: 14,
    fontWeight: "800",
  },
  percentageNumber: {
    color: C.maroon,
    fontSize: 20,
    fontWeight: "900",
  },
  progressBackground: {
    height: 11,
    backgroundColor: C.soft,
    borderRadius: 20,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: C.green,
    borderRadius: 20,
  },

  // LEAVE REQUEST
  pendingBadge: {
    backgroundColor: "#FFF5E3",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pendingBadgeText: {
    color: C.yellow,
    fontSize: 11,
    fontWeight: "900",
  },
  requestItem: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 17,
    paddingBottom: 18,
  },
  requestName: {
    color: C.dark,
    fontWeight: "900",
    fontSize: 15,
  },
  requestDetail: {
    color: C.muted,
    fontSize: 13,
    marginTop: 7,
  },
  requestReason: {
    color: C.text,
    fontSize: 14,
    marginTop: 10,
    lineHeight: 21,
  },
  requestStatus: {
    fontWeight: "900",
    fontSize: 13,
    marginTop: 11,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 15,
  },
  approveButton: {
    backgroundColor: C.green,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  rejectButton: {
    backgroundColor: C.red,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionButtonText: {
    color: C.white,
    fontWeight: "900",
    fontSize: 13,
  },
  disabledButton: {
    opacity: 0.5,
  },

  // API
  apiDropdownHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
  },
  apiDropdownInfo: {
    flex: 1,
  },
  apiCount: {
    color: C.maroon,
    fontSize: 12,
    fontWeight: "800",
  },
  dropdownIcon: {
    color: C.maroon,
    fontSize: 19,
    fontWeight: "900",
    paddingHorizontal: 7,
  },
  apiList: {
    marginTop: 15,
  },
  apiItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  apiAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  apiAvatarText: {
    color: C.maroon,
    fontSize: 18,
    fontWeight: "900",
  },
  emptyText: {
    color: C.muted,
    fontSize: 14,
    paddingVertical: 17,
  },

  // FOOTER
  footer: {
    marginTop: 25,
    marginBottom: 5,
    backgroundColor: C.dark,
    borderRadius: 19,
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  footerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  footerBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  footerLogo: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  footerLogoText: {
    color: C.white,
    fontSize: 24,
    fontWeight: "900",
  },
  footerBrand: {
    color: C.white,
    fontSize: 19,
    fontWeight: "900",
  },
  footerDescription: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    marginTop: 3,
  },
  footerUniversity: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "right",
    flexShrink: 1,
  },
  footerDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.22)",
    marginVertical: 18,
  },
  copyright: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    textAlign: "center",
  },

  // SIDEBAR
  sidebarOverlay: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
    backgroundColor: "rgba(30,10,17,0.48)",
  },
  sidebarBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sidebar: {
    height: "100%",
    backgroundColor: C.white,
    paddingHorizontal: 24,
    paddingTop: 55,
    paddingBottom: 25,
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 22,
    shadowColor: C.dark,
    shadowOffset: { width: -5, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 15,
  },
  sidebarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 23,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  sidebarBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sidebarLogo: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: C.maroon,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarLogoText: {
    color: C.white,
    fontSize: 27,
    fontWeight: "900",
  },
  sidebarBrandName: {
    color: C.dark,
    fontSize: 20,
    fontWeight: "900",
  },
  sidebarBrandCaption: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginTop: 3,
  },
  sidebarClose: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarCloseText: {
    color: C.maroon,
    fontSize: 30,
    lineHeight: 34,
  },
  sidebarUser: {
    backgroundColor: C.cream,
    borderRadius: 14,
    padding: 18,
    marginTop: 24,
    marginBottom: 28,
  },
  sidebarUserLabel: {
    color: C.burgundy,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  sidebarUserName: {
    color: C.dark,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 8,
  },
  sidebarSectionTitle: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  sidebarItem: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  sidebarItemIcon: {
    width: 34,
    color: C.burgundy,
    fontSize: 22,
  },
  sidebarItemText: {
    flex: 1,
    color: C.text,
    fontSize: 16,
    fontWeight: "600",
  },
  sidebarBottom: {
    marginTop: "auto",
  },
  sidebarDivider: {
    height: 1,
    backgroundColor: C.border,
    marginBottom: 17,
  },
  sidebarLogout: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: C.cream,
  },
  sidebarLogoutIcon: {
    color: C.maroon,
    fontSize: 23,
    fontWeight: "800",
  },
  sidebarLogoutText: {
    color: C.maroon,
    fontSize: 15,
    fontWeight: "800",
  },
  sidebarCopyright: {
    color: C.muted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 20,
  },

  // LOGOUT CONFIRMATION
  logoutModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(30,10,17,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  logoutModal: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: C.white,
    borderRadius: 22,
    padding: 24,
    alignItems: "center",
    elevation: 20,
  },
  logoutIconContainer: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: C.soft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  logoutModalIcon: {
    color: C.maroon,
    fontSize: 30,
    fontWeight: "900",
  },
  logoutModalTitle: {
    color: C.dark,
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  logoutModalDescription: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 10,
  },
  logoutErrorBox: {
    width: "100%",
    backgroundColor: "#FEF0EF",
    borderRadius: 10,
    padding: 10,
    marginTop: 14,
  },
  logoutErrorText: {
    color: C.red,
    fontSize: 12,
  },
  logoutModalActions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 22,
  },
  cancelLogoutButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: C.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelLogoutText: {
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
  },
  confirmLogoutButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: C.maroon,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmLogoutText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "900",
  },

  // NOTIFICATION DRAWER
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  notificationButton: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  notificationBell: {
    color: C.white,
    fontSize: 27,
    fontWeight: "700",
  },
  notificationBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: C.red,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.white,
  },
  notificationBadgeText: {
    color: C.white,
    fontSize: 10,
    fontWeight: "900",
  },
  notificationOverlay: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
    backgroundColor: "rgba(20,10,14,0.42)",
  },
  notificationBackdrop: {
    ...StyleSheet.absoluteFill,
  },
  notificationDrawer: {
    width: "88%",
    maxWidth: 390,
    height: "100%",
    backgroundColor: C.cream,
    paddingTop: 58,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 22,
    elevation: 18,
  },
  notificationHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  notificationTitle: {
    color: C.text,
    fontSize: 21,
    fontWeight: "900",
  },
  notificationSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 4,
  },
  notificationClose: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  notificationCloseText: {
    color: C.maroon,
    fontSize: 25,
    lineHeight: 28,
  },
  markAllButton: {
    alignSelf: "flex-end",
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  markAllText: {
    color: C.maroon,
    fontSize: 12,
    fontWeight: "800",
  },
  notificationItem: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginBottom: 10,
    borderRadius: 14,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  notificationDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginTop: 5,
  },
  notificationItemBody: {
    flex: 1,
  },
  notificationItemTitle: {
    color: C.text,
    fontSize: 14,
    fontWeight: "900",
  },
  notificationMessage: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
  notificationTime: {
    color: C.maroon,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 8,
  },
  notificationFootnote: {
    color: C.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 12,
  },
});