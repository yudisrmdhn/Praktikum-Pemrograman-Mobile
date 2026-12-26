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
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";

import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { AuthContext } from "../../contexts/AuthContext";
import { getStudents, type Student } from "../../services/api";
import { getAttendance } from "../../services/attendance";
import {
  requestNotificationPermission,
  sendLocalNotification,
} from "../../services/notification";
import { supabase } from "../../services/supabase";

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
  softCream: "#FBF8F3",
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

type AppNotification = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  color: string;
  read: boolean;
};

type SectionName = "mahasiswa" | "presensi" | "izin";

export default function AdminIndex() {
  const router = useRouter();
  const { section: notificationSection } = useLocalSearchParams<{ section?: string }>();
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
  const [pendingLeaveAction, setPendingLeaveAction] = useState<{
    request: LeaveRequest;
    status: "Disetujui" | "Ditolak";
  } | null>(null);
  const [leaveActionError, setLeaveActionError] = useState("");

  const [students, setStudents] = useState<Profile[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  const [apiStudents, setApiStudents] = useState<Student[]>([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiLoaded, setApiLoaded] = useState(false);
  const [showApiStudents, setShowApiStudents] = useState(false);
  const [showNotificationPanel, setShowNotificationPanel] = useState(false);
  const [pushTitle, setPushTitle] = useState("Pemberitahuan AttendUMM");
  const [pushBody, setPushBody] = useState("");
  const [adminPushToken, setAdminPushToken] = useState<string | null>(null);
  const [adminTokenLoading, setAdminTokenLoading] = useState(false);
  const [pushSending, setPushSending] = useState(false);
  const [pushResult, setPushResult] = useState("");
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationFilter, setNotificationFilter] = useState<
    "all" | "unread"
  >("all");
  const [showAllNotifications, setShowAllNotifications] = useState(false);
  const [markingNotificationId, setMarkingNotificationId] = useState<
    string | null
  >(null);
  const initialNotificationToastShown = useRef(false);
  const [toastTitle, setToastTitle] = useState("Pemberitahuan baru");
  const [toastMessage, setToastMessage] = useState("");
  const toastTranslateY = useRef(new Animated.Value(-190)).current;
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const adminName = auth?.profile?.nama || "Administrator";

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [profileResult, attendanceResult, leaveResult] = await Promise.all([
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
        error instanceof Error ? error.message : "Terjadi kesalahan.",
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

  const markNotificationAsRead = async (notificationId: string) => {
    const currentUserId = auth?.session?.user?.id;
    if (!currentUserId || markingNotificationId) return;
    setMarkingNotificationId(notificationId);
    try {
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notificationId)
        .eq("user_id", currentUserId)
        .eq("is_read", false)
        .select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        // Reload the persisted value before reporting a possible RLS issue.
        const { data: checkData, error: checkError } = await supabase
          .from("notifications")
          .select("id, is_read")
          .eq("id", notificationId)
          .eq("user_id", currentUserId)
          .maybeSingle();
        if (checkError) throw checkError;
        if (!checkData?.is_read) {
          throw new Error(
            "Status baca tidak berubah. Periksa policy UPDATE notifications untuk akun ini.",
          );
        }
      }
      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId ? { ...item, read: true } : item,
        ),
      );
    } catch (error) {
      console.error("Gagal menandai notifikasi admin:", error);
      Alert.alert(
        "Gagal",
        error instanceof Error
          ? error.message
          : "Notifikasi belum berhasil ditandai dibaca.",
      );
    } finally {
      setMarkingNotificationId(null);
    }
  };

  const showNotificationToast = useCallback(
    (title: string, message: string) => {
      setToastTitle(title);
      setToastMessage(message);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTranslateY.setValue(-120);
      toastOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(toastTranslateY, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(toastOpacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
      toastTimer.current = setTimeout(() => {
        Animated.parallel([
          Animated.timing(toastTranslateY, {
            toValue: -190,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.timing(toastOpacity, {
            toValue: 0,
            duration: 220,
            useNativeDriver: true,
          }),
        ]).start();
      }, 4500);
    },
    [toastOpacity, toastTranslateY],
  );

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const notificationLoginUserId = auth?.session?.user?.id;
  useEffect(() => {
    initialNotificationToastShown.current = false;
  }, [notificationLoginUserId]);

  // Ambil notifikasi khusus admin saat dashboard dibuka setelah login.
  useEffect(() => {
    const adminId = auth?.session?.user?.id;
    if (!adminId || auth?.role !== "admin") return;

    let active = true;
    const loadNotifications = async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, message, type, is_read, created_at")
        .eq("user_id", adminId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Gagal memuat notifikasi admin:", error);
        return;
      }
      if (!active) return;

      const mapped: AppNotification[] = (data ?? []).map((item: any) => ({
        id: item.id,
        title: item.title,
        message: item.message,
        createdAt: item.created_at,
        color: C.yellow,
        read: item.is_read,
      }));
      setNotifications(mapped);
      const unread = mapped.filter((item) => !item.read);
      // Toast awal hanya sekali saat dashboard dimuat setelah login.
      if (unread.length > 0 && !initialNotificationToastShown.current) {
        initialNotificationToastShown.current = true;
        showNotificationToast(
          `${unread.length} pemberitahuan belum dibaca`,
          `${unread[0].title}: ${unread[0].message}`,
        );
      }
    };

    void loadNotifications();
    void requestNotificationPermission();

    const channel = supabase
      .channel(`admin-notifications-${adminId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${adminId}`,
        },
        (payload) => {
          const item = payload.new as any;
          const notification: AppNotification = {
            id: item.id,
            title: item.title,
            message: item.message,
            createdAt: item.created_at,
            color: C.yellow,
            read: item.is_read,
          };
          setNotifications((current) =>
            current.some((n) => n.id === item.id)
              ? current
              : [notification, ...current],
          );
          initialNotificationToastShown.current = true;
          showNotificationToast(notification.title, notification.message);
          void sendLocalNotification(
            notification.title,
            notification.message,
          ).catch((error: unknown) => {
            console.error("Gagal menampilkan notifikasi admin:", error);
          });
          if (item.reference_id) {
            void supabase
              .from("leave_requests")
              .select("*")
              .eq("id", item.reference_id)
              .maybeSingle()
              .then(({ data, error }) => {
                if (error) {
                  console.error("Gagal memuat pengajuan baru:", error);
                  return;
                }
                if (data) {
                  setLeaveRequests((current) =>
                    current.some((request) => request.id === data.id)
                      ? current
                      : [data as LeaveRequest, ...current],
                  );
                }
              });
          }
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [auth?.session?.user?.id, auth?.role, showNotificationToast]);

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

  // Membuka bagian dashboard sesuai parameter dari notifikasi.
  // Semua bagian admin tetap berada pada satu halaman /admin.
  useEffect(() => {
    if (loading || !notificationSection) return;

    const section = notificationSection.toLowerCase();
    const timer = setTimeout(() => {
      if (section === "dashboard") {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }

      const sectionMap: Record<string, SectionName> = {
        mahasiswa: "mahasiswa",
        rekap: "presensi",
        presensi: "presensi",
        izin: "izin",
      };
      const target = sectionMap[section];
      if (target) {
        scrollRef.current?.scrollTo({
          y: Math.max(sectionPositions.current[target] - 15, 0),
          animated: true,
        });
      } else {
        console.warn("[ADMIN] Bagian notifikasi tidak dikenal:", notificationSection);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [loading, notificationSection]);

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
          : "Tidak dapat mengambil data API.",
      );
    } finally {
      setApiLoading(false);
    }
  };

  const ADMIN_PUSH_TOKEN_KEY = "attendumm_admin_expo_push_token";

  // Muat token admin yang pernah disimpan pada perangkat ini.
  useEffect(() => {
    let mounted = true;
    SecureStore.getItemAsync(ADMIN_PUSH_TOKEN_KEY)
      .then((token) => {
        if (mounted && token) setAdminPushToken(token);
      })
      .catch((error) => {
        console.error("Gagal memuat token admin lokal:", error);
      });
    return () => { mounted = false; };
  }, []);

  const handleRegisterAdminPushToken = async () => {
    if (adminTokenLoading) return;
    try {
      setAdminTokenLoading(true);

      if (Platform.OS === "web") {
        throw new Error("Expo Push Token harus dibuat dari aplikasi Android atau iOS, bukan browser.");
      }

      let permission = await Notifications.getPermissionsAsync();
      if (permission.status !== "granted") {
        permission = await Notifications.requestPermissionsAsync();
      }
      if (permission.status !== "granted") {
        throw new Error("Izin notifikasi belum diberikan pada perangkat admin.");
      }

      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ??
        Constants.easConfig?.projectId;
      if (!projectId) {
        throw new Error("EAS Project ID tidak ditemukan. Periksa konfigurasi app.json/app.config.");
      }

      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      if (!token) throw new Error("Expo tidak mengembalikan Push Token.");

      // Token hanya disimpan secara lokal di perangkat admin; tidak masuk tabel push_tokens mahasiswa.
      await SecureStore.setItemAsync(ADMIN_PUSH_TOKEN_KEY, token);
      setAdminPushToken(token);
      Alert.alert("Token berhasil diperbarui", "Token perangkat admin sudah tersimpan di perangkat ini dan siap disalin ke Expo Push Notifications Tool.");
    } catch (error) {
      console.error("[ADMIN PUSH] Gagal membuat/memperbarui token:", error);
      Alert.alert("Gagal memperbarui token", error instanceof Error ? error.message : "Terjadi kesalahan saat membuat token admin.");
    } finally {
      setAdminTokenLoading(false);
    }
  };

  const handleCopyAdminPushToken = async () => {
    if (!adminPushToken) {
      Alert.alert("Token belum tersedia", "Tekan Buat / Perbarui Token terlebih dahulu.");
      return;
    }
    try {
      await Clipboard.setStringAsync(adminPushToken);
      Alert.alert("Berhasil", "Expo Push Token admin berhasil disalin.");
    } catch {
      Alert.alert("Gagal", "Token tidak dapat disalin.");
    }
  };

  // Tombol kirim menguji notifikasi ke perangkat admin yang tokennya dibuat di atas.
  const handleSendRemotePush = async () => {
    if (pushSending) return;
    if (!adminPushToken) {
      Alert.alert("Token belum tersedia", "Buat / perbarui token admin terlebih dahulu.");
      return;
    }
    if (!pushTitle.trim() || !pushBody.trim()) {
      Alert.alert("Data belum lengkap", "Isi judul dan pesan notifikasi terlebih dahulu.");
      return;
    }

    try {
      setPushSending(true);
      setPushResult("");
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          to: adminPushToken,
          title: pushTitle.trim(),
          body: pushBody.trim(),
          sound: "default",
          data: { source: "admin_test_notification" },
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.errors?.[0]?.message || result?.message || `HTTP ${response.status}`);
      }
      const ticket = Array.isArray(result?.data) ? result.data[0] : result?.data;
      if (ticket?.status !== "ok") {
        throw new Error(ticket?.message || ticket?.details?.error || "Expo menolak permintaan push notification.");
      }

      const message = "Permintaan notifikasi ke perangkat admin berhasil diterima Expo. Periksa perangkat untuk memastikan notifikasi tampil.";
      setPushResult(message);
      Alert.alert("Notifikasi dikirim", message);
      setPushBody("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Terjadi kesalahan saat mengirim notifikasi.";
      console.error("[ADMIN PUSH] Gagal mengirim:", error);
      setPushResult(`Gagal: ${message}`);
      Alert.alert("Gagal mengirim", message);
    } finally {
      setPushSending(false);
    }
  };

  // Tutup modal menu sampai selesai sebelum membuka modal logout.
  // Ini mencegah dua native Modal bertumpuk pada Android/iOS.
  const handleLogout = () => {
    if (logoutLoading) return;

    setLogoutError("");

    Animated.timing(menuTranslateX, {
      toValue: sidebarWidth,
      duration: 250,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;

      setMenuVisible(false);

      // Beri waktu native Modal menu untuk benar-benar ditutup.
      setTimeout(() => {
        setLogoutModalVisible(true);
      }, 150);
    });
  };

  const confirmLogout = async () => {
    if (logoutLoading) return;

    try {
      setLogoutLoading(true);
      setLogoutError("");

      console.log("[LOGOUT ADMIN] Memulai proses logout");

      if (!auth?.signOut) {
        throw new Error("Fungsi logout AuthContext tidak tersedia.");
      }

      await auth.signOut();

      console.log("[LOGOUT ADMIN] AuthContext signOut selesai");

      setLogoutModalVisible(false);
      router.replace("/login" as any);
    } catch (error) {
      console.error("[LOGOUT ADMIN] Logout gagal:", error);

      setLogoutError(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat keluar dari akun.",
      );
    } finally {
      setLogoutLoading(false);
    }
  };

  // Tampilkan modal konfirmasi agar tombol bekerja di React Native Web dan mobile.
  const updateLeaveStatus = (
    request: LeaveRequest,
    status: "Disetujui" | "Ditolak",
  ) => {
    setLeaveActionError("");
    setPendingLeaveAction({ request, status });
  };

  const confirmLeaveStatus = async () => {
    if (!pendingLeaveAction || processingId) return;

    const { request, status } = pendingLeaveAction;

    try {
      setProcessingId(request.id);
      setLeaveActionError("");

      const { data, error } = await supabase
        .from("leave_requests")
        .update({ status })
        .eq("id", request.id)
        .eq("status", "Menunggu")
        .select("id, status");

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(
          "Status tidak berubah. Pengajuan mungkin sudah diproses atau akses database ditolak.",
        );
      }

      setLeaveRequests((current) =>
        current.map((item) =>
          item.id === request.id ? { ...item, status } : item,
        ),
      );
      setPendingLeaveAction(null);
      await loadData();
    } catch (error) {
      console.error("Gagal memperbarui status pengajuan:", error);
      setLeaveActionError(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memperbarui status.",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const filteredNotifications =
    notificationFilter === "unread"
      ? notifications.filter((item) => !item.read)
      : notifications;
  const visibleNotifications = showAllNotifications
    ? filteredNotifications
    : filteredNotifications.slice(0, 10);

  const totalHadir = attendance.filter(
    (item) => item.status === "Hadir",
  ).length;

  const totalIzin = attendance.filter((item) => item.status === "Izin").length;

  const totalAlpha = attendance.filter(
    (item) => item.status === "Alpha",
  ).length;

  const pendingRequests = leaveRequests.filter(
    (item) => item.status === "Menunggu",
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
        <Text style={styles.loadingText}>Memuat dashboard AttendUMM...</Text>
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

                {notifications.some((item) => !item.read) && (
                  <View style={styles.notificationBadge}>
                    <Text style={styles.notificationBadgeText}>
                      {notifications.filter((item) => !item.read).length > 9
                        ? "9+"
                        : notifications.filter((item) => !item.read).length}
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

            <Text style={styles.heroName}>Selamat datang, {adminName}</Text>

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
                  <Text style={styles.notificationTitle}>Pemberitahuan</Text>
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

              <View style={styles.notificationToolbar}>
                <View style={styles.notificationTabs}>
                  <Pressable
                    style={[
                      styles.notificationTab,
                      notificationFilter === "all" &&
                        styles.notificationTabActive,
                    ]}
                    onPress={() => {
                      setNotificationFilter("all");
                      setShowAllNotifications(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.notificationTabText,
                        notificationFilter === "all" &&
                          styles.notificationTabTextActive,
                      ]}
                    >
                      Semua ({notifications.length})
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.notificationTab,
                      notificationFilter === "unread" &&
                        styles.notificationTabActive,
                    ]}
                    onPress={() => {
                      setNotificationFilter("unread");
                      setShowAllNotifications(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.notificationTabText,
                        notificationFilter === "unread" &&
                          styles.notificationTabTextActive,
                      ]}
                    >
                      Belum dibaca (
                      {notifications.filter((item) => !item.read).length})
                    </Text>
                  </Pressable>
                </View>
                <Pressable
                  style={[
                    styles.markAllButton,
                    notifications.every((item) => item.read) &&
                      styles.markAllButtonDisabled,
                  ]}
                  disabled={notifications.every((item) => item.read)}
                  onPress={async () => {
                    const currentUserId = auth?.session?.user?.id;
                    if (!currentUserId) return;
                    const unreadIds = notifications
                      .filter((item) => !item.read)
                      .map((item) => item.id);
                    if (unreadIds.length === 0) return;
                    const { data, error } = await supabase
                      .from("notifications")
                      .update({ is_read: true })
                      .eq("user_id", currentUserId)
                      .in("id", unreadIds)
                      .eq("is_read", false)
                      .select("id");
                    if (error) {
                      console.error(
                        "Gagal menandai semua notifikasi admin:",
                        error,
                      );
                      Alert.alert(
                        "Gagal",
                        error.message ||
                          "Notifikasi belum berhasil ditandai dibaca.",
                      );
                      return;
                    }
                    const updatedIds = new Set(
                      (data ?? []).map((item: { id: string }) => item.id),
                    );
                    if (updatedIds.size !== unreadIds.length) {
                      Alert.alert(
                        "Belum semua diperbarui",
                        "Sebagian notifikasi tidak berubah. Periksa policy UPDATE pada tabel notifications di Supabase.",
                      );
                    }
                    setNotifications((current) =>
                      current.map((item) =>
                        updatedIds.has(item.id)
                          ? { ...item, read: true }
                          : item,
                      ),
                    );
                  }}
                >
                  <Text style={styles.markAllText}>Tandai semua dibaca</Text>
                </Pressable>
              </View>

              <ScrollView
                style={styles.notificationList}
                showsVerticalScrollIndicator={false}
              >
                {visibleNotifications.length === 0 ? (
                  <Text style={styles.notificationEmpty}>
                    {notificationFilter === "unread"
                      ? "Tidak ada pemberitahuan yang belum dibaca."
                      : "Belum ada pemberitahuan."}
                  </Text>
                ) : (
                  visibleNotifications.map((notification) => (
                    <Pressable
                      key={notification.id}
                      onPress={() => {
                        if (!notification.read)
                          void markNotificationAsRead(notification.id);
                      }}
                      disabled={markingNotificationId === notification.id}
                      style={[
                        styles.notificationItem,
                        notification.read && styles.notificationItemRead,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${notification.title}, ${notification.read ? "sudah dibaca" : "belum dibaca"}. Tekan untuk menandai dibaca.`}
                    >
                      <View
                        style={[
                          styles.notificationDot,
                          {
                            backgroundColor: notification.read
                              ? C.border
                              : notification.color,
                          },
                        ]}
                      />
                      <View style={styles.notificationItemBody}>
                        <View style={styles.notificationItemTitleRow}>
                          <Text style={styles.notificationItemTitle}>
                            {notification.title}
                          </Text>
                          <Text
                            style={[
                              styles.notificationReadLabel,
                              notification.read &&
                                styles.notificationReadLabelDone,
                            ]}
                          >
                            {markingNotificationId === notification.id
                              ? "Menyimpan..."
                              : notification.read
                                ? "Dibaca"
                                : "Baru · Tandai dibaca"}
                          </Text>
                        </View>
                        <Text style={styles.notificationMessage}>
                          {notification.message}
                        </Text>
                        <Text style={styles.notificationTime}>
                          {new Date(notification.createdAt).toLocaleString(
                            "id-ID",
                          )}
                        </Text>
                      </View>
                    </Pressable>
                  ))
                )}
                {filteredNotifications.length > 10 && (
                  <Pressable
                    style={styles.showAllButton}
                    onPress={() =>
                      setShowAllNotifications((current) => !current)
                    }
                  >
                    <Text style={styles.showAllButtonText}>
                      {showAllNotifications
                        ? "Tampilkan lebih sedikit"
                        : `Lihat semua notifikasi ({filteredNotifications.length})`}
                    </Text>
                  </Pressable>
                )}
                <Text style={styles.notificationFootnote}>
                  Notifikasi tersimpan pada akun admin dan ditampilkan kembali
                  saat login.
                </Text>
              </ScrollView>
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
            <Pressable style={styles.sidebarBackdrop} onPress={closeMenu} />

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
                    <Text style={styles.sidebarBrandName}>AttendUMM</Text>
                    <Text style={styles.sidebarBrandCaption}>ADMIN PORTAL</Text>
                  </View>
                </View>

                <Pressable onPress={closeMenu} style={styles.sidebarClose}>
                  <Text style={styles.sidebarCloseText}>×</Text>
                </Pressable>
              </View>

              <View style={styles.sidebarUser}>
                <Text style={styles.sidebarUserLabel}>ADMINISTRATOR</Text>
                <Text style={styles.sidebarUserName}>{adminName}</Text>
              </View>

              <Text style={styles.sidebarSectionTitle}>MENU NAVIGASI</Text>

              <Pressable style={styles.sidebarItem} onPress={scrollToTop}>
                <Text style={styles.sidebarItemIcon}>⌂</Text>
                <Text style={styles.sidebarItemText}>Dashboard Admin</Text>
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => scrollToSection("mahasiswa")}
              >
                <Text style={styles.sidebarItemIcon}>♙</Text>
                <Text style={styles.sidebarItemText}>Data Mahasiswa</Text>
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => scrollToSection("presensi")}
              >
                <Text style={styles.sidebarItemIcon}>▤</Text>
                <Text style={styles.sidebarItemText}>Rekap Presensi</Text>
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => scrollToSection("izin")}
              >
                <Text style={styles.sidebarItemIcon}>✉</Text>
                <Text style={styles.sidebarItemText}>Pengajuan Izin</Text>
              </Pressable>

              <View style={styles.sidebarBottom}>
                <View style={styles.sidebarDivider} />

                <Pressable style={styles.sidebarLogout} onPress={handleLogout}>
                  <Text style={styles.sidebarLogoutIcon}>↪</Text>
                  <Text style={styles.sidebarLogoutText}>Keluar dari akun</Text>
                </Pressable>

                <Text style={styles.sidebarCopyright}>© 2026 AttendUMM</Text>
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
          <StatCard number={totalHadir} label="Total Hadir" color={C.green} />
          <StatCard
            number={pendingRequests}
            label="Izin Menunggu"
            color={C.yellow}
          />
          <StatCard number={totalAlpha} label="Total Alpha" color={C.red} />
        </View>

        {/* REMOTE PUSH COMPOSER */}
        <View
          style={{
            backgroundColor: C.white,
            borderWidth: 1,
            borderColor: C.border,
            borderRadius: 16,
            padding: 16,
            marginBottom: 20,
          }}
        >
          <Text style={{ color: C.maroon, fontSize: 13, fontWeight: "800", letterSpacing: 0.5 }}>
            REMOTE PUSH NOTIFICATION
          </Text>
          <Text style={{ color: C.text, fontSize: 17, fontWeight: "700", marginTop: 5 }}>
            Kirim notifikasi ke mahasiswa
          </Text>
          <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 5 }}>
            Token ini khusus untuk perangkat admin yang sedang digunakan. Salin token untuk pengujian melalui Expo Push Notifications Tool. Tombol kirim di bawah mengirim notifikasi langsung ke perangkat admin ini.
          </Text>

          <Text style={{ color: C.text, fontSize: 12, fontWeight: "700", marginTop: 14, marginBottom: 6 }}>
            Expo Push Token Admin
          </Text>
          <View style={{ padding: 11, borderRadius: 9, borderWidth: 1, borderColor: C.border, backgroundColor: C.softCream }}>
            <Text selectable style={{ color: C.text, fontSize: 11, lineHeight: 17 }}>
              {adminPushToken || "Token admin belum dimuat. Tekan Buat / Perbarui Token."}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 9 }}>
            <Pressable
              onPress={() => void handleRegisterAdminPushToken()}
              disabled={adminTokenLoading}
              style={{ flex: 1, padding: 12, borderRadius: 9, backgroundColor: C.maroon, alignItems: "center", opacity: adminTokenLoading ? 0.6 : 1 }}
            >
              <Text style={{ color: C.white, fontWeight: "700", fontSize: 12 }}>
                {adminTokenLoading ? "Memperbarui..." : "Buat / Perbarui Token"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleCopyAdminPushToken()}
              disabled={!adminPushToken}
              style={{ paddingHorizontal: 18, justifyContent: "center", borderRadius: 9, backgroundColor: C.soft, borderWidth: 1, borderColor: C.border, opacity: adminPushToken ? 1 : 0.5 }}
            >
              <Text style={{ color: C.maroon, fontWeight: "700", fontSize: 12 }}>Salin</Text>
            </Pressable>
          </View>

          <Text style={{ color: C.text, fontSize: 12, fontWeight: "700", marginTop: 14, marginBottom: 6 }}>
            Judul Notifikasi
          </Text>
          <TextInput
            value={pushTitle}
            onChangeText={setPushTitle}
            placeholder="Judul notifikasi"
            style={{ borderWidth: 1, borderColor: C.border, borderRadius: 9, padding: 11, color: C.text }}
          />

          <Text style={{ color: C.text, fontSize: 12, fontWeight: "700", marginTop: 12, marginBottom: 6 }}>
            Pesan Notifikasi
          </Text>
          <TextInput
            value={pushBody}
            onChangeText={setPushBody}
            placeholder="Tulis pesan untuk mahasiswa..."
            multiline
            textAlignVertical="top"
            style={{ minHeight: 90, borderWidth: 1, borderColor: C.border, borderRadius: 9, padding: 11, color: C.text }}
          />

          {pushResult ? (
            <Text style={{ color: C.green, fontSize: 12, marginTop: 8 }}>
              {pushResult}
            </Text>
          ) : null}

          <Pressable
            onPress={() => void handleSendRemotePush()}
            disabled={pushSending || !adminPushToken}
            style={{
              backgroundColor: C.maroon,
              borderRadius: 9,
              paddingVertical: 13,
              alignItems: "center",
              marginTop: 12,
              opacity: pushSending || !adminPushToken ? 0.55 : 1,
            }}
          >
            <Text style={{ color: C.white, fontWeight: "700" }}>
              {pushSending ? "Mengirim..." : "Kirim Notifikasi Sekarang"}
            </Text>
          </Pressable>
        </View>

        {/* STUDENT DATA */}
        <View
          onLayout={(event) => {
            sectionPositions.current.mahasiswa = event.nativeEvent.layout.y;
          }}
        >
          <SectionHeading title="Data Mahasiswa" />

          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>Mahasiswa Terdaftar</Text>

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
                    <Text style={styles.studentRoleText}>Mahasiswa</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>

        {/* ATTENDANCE */}
        <View
          onLayout={(event) => {
            sectionPositions.current.presensi = event.nativeEvent.layout.y;
          }}
        >
          <SectionHeading title="Rekap Presensi" />

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Ringkasan Kehadiran</Text>

            <Text style={styles.cardDescription}>
              Rekap berdasarkan data presensi yang berhasil diambil.
            </Text>

            <AttendanceRow label="Hadir" value={totalHadir} color={C.green} />
            <AttendanceRow label="Izin" value={totalIzin} color={C.yellow} />
            <AttendanceRow label="Alpha" value={totalAlpha} color={C.red} />

            <View style={styles.totalAttendance}>
              <Text style={styles.totalLabel}>Total Catatan Presensi</Text>
              <Text style={styles.totalValue}>{totalAttendance}</Text>
            </View>

            <View style={styles.percentageHeader}>
              <Text style={styles.percentageTitle}>Persentase Kehadiran</Text>
              <Text style={styles.percentageNumber}>{percentage}%</Text>
            </View>

            <View style={styles.progressBackground}>
              <View
                style={[styles.progressFill, { width: `${percentage}%` }]}
              />
            </View>
          </View>
        </View>

        {/* LEAVE REQUESTS */}
        <View
          onLayout={(event) => {
            sectionPositions.current.izin = event.nativeEvent.layout.y;
          }}
        >
          <SectionHeading title="Pengajuan Izin" />

          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>Permohonan Mahasiswa</Text>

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
              <Text style={styles.emptyText}>Belum ada pengajuan izin.</Text>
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
                          processingId === request.id && styles.disabledButton,
                        ]}
                        onPress={() => updateLeaveStatus(request, "Disetujui")}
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
                          processingId === request.id && styles.disabledButton,
                        ]}
                        onPress={() => updateLeaveStatus(request, "Ditolak")}
                      >
                        <Text style={styles.actionButtonText}>Tolak</Text>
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
                    <Text style={styles.studentName}>{student.name}</Text>
                    <Text style={styles.studentDetail}>{student.email}</Text>
                  </View>
                </View>
              ))}

              {apiStudents.length === 0 && (
                <Text style={styles.emptyText}>Tidak ada data API.</Text>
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
                <Text style={styles.footerDescription}>Admin Portal</Text>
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

            <Text style={styles.logoutModalTitle}>Keluar dari AttendUMM?</Text>

            <Text style={styles.logoutModalDescription}>
              Apakah Anda yakin ingin mengakhiri sesi akun ini? Anda perlu login
              kembali untuk mengakses AttendUMM.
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
      {/* LEAVE REQUEST CONFIRMATION */}
      <Modal
        visible={pendingLeaveAction !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!processingId) {
            setPendingLeaveAction(null);
            setLeaveActionError("");
          }
        }}
      >
        <View style={styles.logoutModalOverlay}>
          <View style={styles.logoutModal}>
            <View style={styles.logoutIconContainer}>
              <Text style={styles.logoutModalIcon}>
                {pendingLeaveAction?.status === "Disetujui" ? "✓" : "×"}
              </Text>
            </View>

            <Text style={styles.logoutModalTitle}>
              {pendingLeaveAction?.status === "Disetujui"
                ? "Setujui Pengajuan?"
                : "Tolak Pengajuan?"}
            </Text>

            <Text style={styles.logoutModalDescription}>
              {pendingLeaveAction
                ? `Apakah Anda yakin ingin ${pendingLeaveAction.status.toLowerCase()} pengajuan dari NIM ${pendingLeaveAction.request.nim || "-"}?`
                : ""}
            </Text>

            {leaveActionError !== "" && (
              <View style={styles.logoutErrorBox}>
                <Text style={styles.logoutErrorText}>{leaveActionError}</Text>
              </View>
            )}

            <View style={styles.logoutModalActions}>
              <Pressable
                style={styles.cancelLogoutButton}
                onPress={() => {
                  setPendingLeaveAction(null);
                  setLeaveActionError("");
                }}
                disabled={processingId !== null}
              >
                <Text style={styles.cancelLogoutText}>Batal</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.confirmLogoutButton,
                  pendingLeaveAction?.status === "Ditolak" && {
                    backgroundColor: C.red,
                  },
                  processingId !== null && styles.disabledButton,
                ]}
                onPress={() => void confirmLeaveStatus()}
                disabled={processingId !== null || pendingLeaveAction === null}
              >
                {processingId !== null ? (
                  <ActivityIndicator color={C.white} size="small" />
                ) : (
                  <Text style={styles.confirmLogoutText}>
                    {pendingLeaveAction?.status === "Disetujui"
                      ? "Ya, Setujui"
                      : "Ya, Tolak"}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {toastMessage ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastContainer,
            {
              opacity: toastOpacity,
              transform: [{ translateY: toastTranslateY }],
            },
          ]}
        >
          <View style={styles.toastTopRow}>
            <View style={styles.toastBrandRow}>
              <View style={styles.toastIconWrap}>
                <Text style={styles.toastIcon}>🔔</Text>
              </View>
              <Text style={styles.toastBrand}>AttendUMM</Text>
            </View>
            <View style={styles.toastStatusBadge}>
              <Text style={styles.toastStatusText}>INFO</Text>
            </View>
          </View>
          <Text style={styles.toastTitle} numberOfLines={2}>
            {toastTitle}
          </Text>
          <Text style={styles.toastText}>{toastMessage}</Text>
        </Animated.View>
      ) : null}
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
    fontSize: 25,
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
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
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
    fontSize: 14,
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
    width: "96%",
    maxWidth: 640,
    height: "100%",
    backgroundColor: C.cream,
    paddingTop: 64,
    paddingHorizontal: 30,
    paddingBottom: 24,
    borderTopLeftRadius: 24,
    borderBottomLeftRadius: 24,
    elevation: 18,
  },
  notificationToolbar: {
    paddingTop: 14,
    paddingBottom: 8,
    gap: 10,
  },
  notificationTabs: {
    flexDirection: "row",
    gap: 8,
  },
  notificationTab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  notificationTabActive: {
    backgroundColor: C.maroon,
    borderColor: C.maroon,
  },
  notificationTabText: {
    color: C.muted,
    fontSize: 13,
    fontWeight: "800",
  },
  notificationTabTextActive: {
    color: C.white,
  },
  markAllButtonDisabled: {
    opacity: 0.4,
  },
  showAllButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: C.soft,
    borderWidth: 1,
    borderColor: C.border,
  },
  showAllButtonText: {
    color: C.maroon,
    fontSize: 14,
    fontWeight: "900",
  },
  notificationList: {
    flex: 1,
    marginTop: 4,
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
    fontSize: 14,
    marginTop: 5,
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
    paddingHorizontal: 8,
  },
  markAllText: {
    color: C.maroon,
    fontSize: 12,
    fontWeight: "800",
  },
  notificationItem: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 22,
    paddingHorizontal: 20,
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  notificationItemRead: {
    backgroundColor: C.softCream || C.white,
    opacity: 0.78,
  },
  notificationItemTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  notificationReadLabel: {
    color: C.maroon,
    backgroundColor: C.soft,
    fontSize: 12,
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
  },
  notificationReadLabelDone: {
    color: C.muted,
    backgroundColor: C.cream,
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
    fontSize: 18,
    fontWeight: "900",
    flex: 1,
  },
  notificationMessage: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  notificationTime: {
    color: C.maroon,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 10,
  },
  notificationEmpty: {
    color: C.muted,
    textAlign: "center",
    paddingVertical: 28,
    fontSize: 15,
  },
  toastContainer: {
    position: "absolute",
    top: 58,
    left: 16,
    right: 16,
    zIndex: 9999,
    elevation: 20,
    backgroundColor: C.white,
    borderLeftWidth: 5,
    borderLeftColor: C.maroon,
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 18,
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
  },
  toastTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  toastBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  toastIconWrap: {
    width: 27,
    height: 27,
    borderRadius: 9,
    backgroundColor: C.softCream,
    alignItems: "center",
    justifyContent: "center",
  },
  toastIcon: {
    color: C.maroon,
    fontSize: 19,
    fontWeight: "900",
    lineHeight: 22,
  },
  toastBrand: {
    color: C.maroon,
    fontSize: 14,
    fontWeight: "900",
  },
  toastStatusBadge: {
    backgroundColor: C.softCream,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  toastStatusText: {
    color: C.maroon,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  toastTitle: {
    color: C.maroon,
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 21,
    marginBottom: 4,
  },
  toastText: {
    color: C.text,
    fontSize: 14,
    lineHeight: 21,
    flexShrink: 1,
  },
  notificationFootnote: {
    color: C.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 12,
  },
});
