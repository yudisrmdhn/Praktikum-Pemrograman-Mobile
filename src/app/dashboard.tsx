import { LinearGradient } from "expo-linear-gradient";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

import { AuthContext } from "../contexts/AuthContext";
import { addAttendance, getAttendance } from "../services/attendance";
import {
  cancelLocalNotification,
  getScheduledNotifications,
  requestNotificationPermission,
  scheduleDailyNotification,
  scheduleWeeklyNotification,
  sendLocalNotification,
} from "../services/notification";
import { registerPushToken } from "../services/pushNotificationService";
import { supabase } from "../services/supabase";

import * as Clipboard from "expo-clipboard";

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
  greenBg: "#EAF5EE",
  yellow: "#A87520",
  yellowBg: "#FFF5E3",
  red: "#B42318",
  redBg: "#FEF0EF",
};

type Attendance = {
  id: string;
  user_id: string;
  nim: string;
  mata_kuliah: string;
  status: "Hadir" | "Izin" | "Alpha";
  created_at: string;
  tanggal?: string;
};

type LeaveRequest = {
  id: string;
  user_id: string;
  nim: string;
  mata_kuliah: string;
  tanggal: string;
  jenis_izin: "Sakit" | "Izin";
  alasan: string;
  status: "Menunggu" | "Disetujui" | "Ditolak";
  created_at: string;
};

type AppNotification = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  color: string;
  read: boolean;
};

type Course = {
  id: number | string;
  day: string;
  name: string;
  startTime: string;
  endTime: string;
  time: string;
  className: string;
  room: string;
};

type ScheduleRow = {
  id: number;
  user_id: string;
  hari: string;
  mata_kuliah: string;
  jenis: string;
  waktu_mulai: string;
  waktu_selesai: string;
  kelas: string | null;
  laboratorium: string | null;
  ruangan: string | null;
};

const courses: Course[] = [
  {
    id: 1,
    day: "Senin",
    name: "Piranti Cerdas",
    startTime: "10:20",
    endTime: "12:00",
    time: "10.20–12.00",
    className: "B",
    room: "612 (GKB III)",
  },
  {
    id: 2,
    day: "Senin",
    name: "Pemrograman Fungsional",
    startTime: "13:00",
    endTime: "14:40",
    time: "13.00–14.40",
    className: "E",
    room: "612 (GKB III)",
  },
  {
    id: 3,
    day: "Selasa",
    name: "Pemrograman Mobile",
    startTime: "07:00",
    endTime: "08:40",
    time: "07.00–08.40",
    className: "C",
    room: "403 (GKB II)",
  },
  {
    id: 4,
    day: "Selasa",
    name: "Metode Penelitian",
    startTime: "13:00",
    endTime: "14:40",
    time: "13.00–14.40",
    className: "E",
    room: "3082 (GKB II)",
  },
  {
    id: 5,
    day: "Rabu",
    name: "Pemrograman Web",
    startTime: "07:00",
    endTime: "08:40",
    time: "07.00–08.40",
    className: "D",
    room: "403 (GKB II)",
  },
  {
    id: 6,
    day: "Rabu",
    name: "Pengantar Game",
    startTime: "10:20",
    endTime: "12:00",
    time: "10.20–12.00",
    className: "B",
    room: "3082 (GKB II)",
  },
  {
    id: 7,
    day: "Kamis",
    name: "Etika dan Profesi",
    startTime: "11:10",
    endTime: "14:40",
    time: "11.10–14.40",
    className: "I",
    room: "215 (GKB I)",
  },
];

const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const getTodayName = () =>
  ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][
    new Date().getDay()
  ];

const getLocalDate = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDate = (date: Date) =>
  date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const isWithinCourseTime = (course: Course) => {
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = course.startTime.split(":").map(Number);
  const [eh, em] = course.endTime.split(":").map(Number);

  return current >= sh * 60 + sm && current < eh * 60 + em;
};

const getCourseTimeStatus = (course: Course) => {
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = course.startTime.split(":").map(Number);
  const [eh, em] = course.endTime.split(":").map(Number);

  if (current < sh * 60 + sm) return "Belum dimulai";
  if (current < eh * 60 + em) return "Berlangsung";
  return "Selesai";
};

export default function Dashboard() {
  const router = useRouter();
  const auth = useContext(AuthContext);
  const profile = auth?.profile;

  const [nimClipboard, setNimClipboard] = useState("");
  const handleReadClipboard = async () => {
    try {
      const copiedText = await Clipboard.getStringAsync();

      if (!copiedText.trim()) {
        Alert.alert("Informasi", "Clipboard masih kosong.");
        return;
      }

      setNimClipboard(copiedText.trim());
    } catch (error) {
      Alert.alert("Error", "Gagal membaca clipboard.");
    }
  };

  const { width } = useWindowDimensions();

  const [selectedDay, setSelectedDay] = useState(() =>
    days.includes(getTodayName()) ? getTodayName() : "Senin",
  );
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [practicalCourses, setPracticalCourses] = useState<Course[]>([]);
  const [reminderIds, setReminderIds] = useState<Record<string, string>>({});
  const [reminderLoading, setReminderLoading] = useState<string | null>(null);
  const [testDelayId, setTestDelayId] = useState<string | null>(null);
  const testDelayIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const [testNoonId, setTestNoonId] = useState<string | null>(null);
  const [testScheduleLoading, setTestScheduleLoading] = useState<string | null>(
    null,
  );
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [pushTokenLoading, setPushTokenLoading] = useState(false);
  const [pushTokenError, setPushTokenError] = useState<string | null>(null);

  // Mode uji: jadwal dummy hanya tampil di aplikasi dan tidak disimpan ke Supabase.
  const testMode = true;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);

  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [leaveType, setLeaveType] = useState<"Sakit" | "Izin">("Sakit");
  const [leaveReason, setLeaveReason] = useState("");

  const [menuMounted, setMenuMounted] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutOpeningRef = useRef(false);
  const logoutOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [clock, setClock] = useState(new Date());
  const [showNotificationPanel, setShowNotificationPanel] = useState(false);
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
  const leaveStatusCache = useRef(new Map<string, string>());
  const syncingAlpha = useRef(false);

  const menuTranslateX = useRef(new Animated.Value(400)).current;

  const sidebarWidth = Math.min(width * 0.82, 380);

  const openMenu = () => {
    setMenuMounted(true);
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
      if (finished) setMenuMounted(false);
    });
  };

  useEffect(() => {
    const interval = setInterval(() => setClock(new Date()), 30000);
    return () => clearInterval(interval);
  }, []);

  const loadAttendance = useCallback(async () => {
    try {
      const data = await getAttendance();
      setAttendance((data ?? []) as Attendance[]);
    } catch (error) {
      console.error("Gagal mengambil presensi:", error);
      Alert.alert("Gagal", "Tidak dapat mengambil riwayat presensi.");
    }
  }, []);

  const loadLeaveRequests = useCallback(async () => {
    try {
      const userId = auth?.session?.user?.id ?? auth?.user?.id;
      if (!userId) {
        setLeaveRequests([]);
        return;
      }

      const { data, error } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      const requests = (data ?? []) as LeaveRequest[];
      leaveStatusCache.current = new Map(
        requests.map((item) => [item.id, item.status]),
      );
      setLeaveRequests(requests);
    } catch (error) {
      console.error("Gagal mengambil pengajuan izin:", error);
    }
  }, []);

  const loadSchedules = useCallback(async () => {
    const userId = auth?.session?.user?.id;

    if (!userId) {
      setPracticalCourses([]);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("schedules")
        .select(
          "id, user_id, hari, mata_kuliah, jenis, waktu_mulai, waktu_selesai, kelas, laboratorium, ruangan",
        )
        .eq("user_id", userId)
        .eq("jenis", "praktikum")
        .order("waktu_mulai", { ascending: true });

      if (error) throw error;

      const mappedSchedules: Course[] = ((data ?? []) as ScheduleRow[]).map(
        (item) => {
          const startTime = item.waktu_mulai.slice(0, 5);
          const endTime = item.waktu_selesai.slice(0, 5);
          const room = [item.laboratorium, item.ruangan]
            .filter(Boolean)
            .join(" · ");

          return {
            id: `praktikum-${item.id}`,
            day: item.hari,
            name: `Praktikum ${item.mata_kuliah}`,
            startTime,
            endTime,
            time: `${startTime.replace(":", ".")}–${endTime.replace(":", ".")}`,
            className: item.kelas || "-",
            room: room || "-",
          };
        },
      );

      setPracticalCourses(mappedSchedules);
    } catch (error) {
      console.error("Gagal mengambil jadwal praktikum:", error);
      Alert.alert("Gagal", "Tidak dapat mengambil jadwal praktikum.");
    }
  }, [auth?.session?.user?.id]);

  // Perbarui riwayat setiap kali halaman dashboard kembali difokuskan,
  // misalnya setelah mahasiswa selesai mengirim surat dari halaman /surat.
  useFocusEffect(
    useCallback(() => {
      if (auth?.role === "mahasiswa") {
        void loadLeaveRequests();
      }
      return undefined;
    }, [auth?.role, loadLeaveRequests]),
  );

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadAttendance(),
        loadLeaveRequests(),
        loadSchedules(),
      ]);
    } finally {
      setLoading(false);
    }
  }, [loadAttendance, loadLeaveRequests, loadSchedules]);

  useEffect(() => {
    if (!auth || auth.loading) return;

    if (!auth.session) {
      router.replace("/login");
      return;
    }

    if (auth.role === "admin") {
      router.replace("/login");
      return;
    }

    if (auth.role === "mahasiswa") {
      void refreshData();
    }
  }, [auth?.loading, auth?.session, auth?.role, refreshData]);

  const markNotificationAsRead = async (notificationId: string) => {
    const currentUserId = auth?.session?.user?.id ?? auth?.user?.id;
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
      console.error("Gagal menandai notifikasi mahasiswa:", error);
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

  // Ambil token perangkat milik akun yang sedang login.
  const loadRegisteredPushToken = useCallback(async () => {
    const userId = auth?.session?.user?.id ?? auth?.user?.id;
    if (!userId || auth?.role !== "mahasiswa") {
      setExpoPushToken(null);
      return;
    }

    const { data, error } = await supabase
      .from("push_tokens")
      .select("expo_push_token")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Gagal memuat Expo Push Token:", error);
      setPushTokenError(error.message);
      return;
    }

    setExpoPushToken(data?.expo_push_token ?? null);
    setPushTokenError(null);
  }, [auth?.session?.user?.id, auth?.user?.id, auth?.role]);

  // Muat token yang sudah tersimpan, lalu daftarkan otomatis jika belum ada.
  const pushRegistrationAttempted = useRef<string | null>(null);

  useEffect(() => {
    const userId = auth?.session?.user?.id ?? auth?.user?.id;
    if (!userId || auth?.role !== "mahasiswa") {
      pushRegistrationAttempted.current = null;
      void loadRegisteredPushToken();
      return;
    }

    void (async () => {
      await loadRegisteredPushToken();

      // Hindari meminta izin berulang kali akibat render ulang.
      if (pushRegistrationAttempted.current === userId) return;
      pushRegistrationAttempted.current = userId;

      const token = await registerPushToken();
      if (token) {
        setExpoPushToken(token);
        setPushTokenError(null);
      } else {
        setPushTokenError(
          "Token belum terdaftar. Periksa izin notifikasi dan konfigurasi EAS.",
        );
      }
    })();
  }, [
    auth?.session?.user?.id,
    auth?.user?.id,
    auth?.role,
    loadRegisteredPushToken,
  ]);

  const handleRegisterPushToken = async () => {
    const userId = auth?.session?.user?.id ?? auth?.user?.id;
    if (!userId || pushTokenLoading) return;

    setPushTokenLoading(true);
    setPushTokenError(null);
    try {
      const token = await registerPushToken();
      if (!token) {
        setPushTokenError(
          "Pendaftaran token gagal. Periksa izin notifikasi dan konfigurasi EAS.",
        );
        Alert.alert(
          "Pendaftaran Gagal",
          "Expo Push Token belum berhasil didaftarkan.",
        );
        return;
      }

      setExpoPushToken(token);
      await loadRegisteredPushToken();
      Alert.alert(
        "Berhasil",
        "Expo Push Token berhasil didaftarkan dan disimpan.",
      );
    } finally {
      setPushTokenLoading(false);
    }
  };

  const handleCopyPushToken = async () => {
    if (!expoPushToken) return;
    try {
      await Clipboard.setStringAsync(expoPushToken);
      Alert.alert("Berhasil", "Expo Push Token berhasil disalin.");
    } catch (error) {
      console.error("Gagal menyalin Expo Push Token:", error);
      Alert.alert("Gagal", "Token tidak berhasil disalin.");
    }
  };

  const notificationLoginUserId = auth?.session?.user?.id ?? auth?.user?.id;
  useEffect(() => {
    initialNotificationToastShown.current = false;
  }, [notificationLoginUserId]);

  // Sinkronkan perubahan status pengajuan ke daftar pengajuan mahasiswa.
  // Notifikasi ditangani dari tabel notifications agar tetap tersedia saat offline.
  useEffect(() => {
    const userId = auth?.session?.user?.id ?? auth?.user?.id;
    if (!userId || auth?.role !== "mahasiswa") return;

    const channel = supabase
      .channel(`student-leave-status-${userId}-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "leave_requests",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const updated = payload.new as LeaveRequest;
          if (!updated?.id) return;
          leaveStatusCache.current.set(updated.id, updated.status);
          setLeaveRequests((current) =>
            current.map((item) =>
              item.id === updated.id ? { ...item, ...updated } : item,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [auth?.session?.user?.id, auth?.user?.id, auth?.role]);

  // Muat notifikasi tersimpan saat mahasiswa login, lalu dengarkan notifikasi baru.
  useEffect(() => {
    const userId = auth?.session?.user?.id ?? auth?.user?.id;
    if (!userId || auth?.role !== "mahasiswa") return;

    let active = true;
    const mapNotification = (item: any): AppNotification => ({
      id: item.id,
      title: item.title,
      message: item.message,
      createdAt: item.created_at,
      color:
        item.type === "leave_rejected"
          ? C.red
          : item.type === "leave_approved"
            ? C.green
            : C.maroon,
      read: Boolean(item.is_read),
    });

    const loadNotifications = async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, message, type, is_read, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Gagal memuat notifikasi mahasiswa:", error);
        return;
      }
      if (!active) return;

      const mapped = (data ?? []).map(mapNotification);
      setNotifications(mapped);
      const newestUnread = mapped.find((item) => !item.read);
      if (newestUnread && !initialNotificationToastShown.current) {
        initialNotificationToastShown.current = true;
        showNotificationToast(newestUnread.title, newestUnread.message);
      }
    };

    void loadNotifications();

    const channel = supabase
      .channel(`student-notifications-${userId}-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const notification = mapNotification(payload.new);
          setNotifications((current) => {
            if (current.some((item) => item.id === notification.id))
              return current;
            return [notification, ...current];
          });
          initialNotificationToastShown.current = true;
          showNotificationToast(notification.title, notification.message);
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [
    auth?.session?.user?.id,
    auth?.user?.id,
    auth?.role,
    showNotificationToast,
  ]);

  const filteredNotifications =
    notificationFilter === "unread"
      ? notifications.filter((item) => !item.read)
      : notifications;
  const visibleNotifications = showAllNotifications
    ? filteredNotifications
    : filteredNotifications.slice(0, 10);

  const testCourse: Course = {
    id: "TEST-NOTIFICATION",
    day: getTodayName(),
    name: "TES NOTIFIKASI",
    startTime: "00:00",
    endTime: "23:59",
    time: "00.00–23.59",
    className: "TEST",
    room: "Uji Coba Notifikasi",
  };

  const allCourses = useMemo(
    () => [...courses, ...practicalCourses, ...(testMode ? [testCourse] : [])],
    [practicalCourses, testMode],
  );

  const coursesByDay = useMemo(
    () =>
      allCourses
        .filter((course) => course.day === selectedDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [allCourses, selectedDay],
  );

  const handleDaySelect = (day: string) => {
    setSelectedDay(day);
    setSelectedCourse(null);
    setShowLeaveForm(false);
  };

  const handleCourseSelect = (course: Course) => {
    setSelectedCourse(course);
    setShowLeaveForm(false);
    setLeaveReason("");
  };

  // Muat status pengingat dari notifikasi yang masih terjadwal di perangkat.
  const refreshCourseReminders = useCallback(async () => {
    const scheduled = await getScheduledNotifications();
    const next: Record<string, string> = {};
    scheduled.forEach((item) => {
      const courseId = item.content.data?.courseId;
      if (typeof courseId === "string") next[courseId] = item.identifier;
    });
    setReminderIds(next);
  }, []);

  useEffect(() => {
    void refreshCourseReminders();
  }, [refreshCourseReminders, practicalCourses]);

  // Pulihkan status pengingat harian pukul 12.00 dari jadwal lokal perangkat.
  // Pengulangan 5 detik memakai timer saat dashboard aktif, bukan scheduled notification,
  // karena iOS membatasi repeating notification native dengan interval sangat pendek.
  useEffect(() => {
    const refreshTestReminders = async () => {
      const scheduled = await getScheduledNotifications();
      const noon = scheduled.find(
        (item) => item.content.data?.testNotificationType === "daily-noon",
      );
      setTestNoonId(noon?.identifier ?? null);
    };
    void refreshTestReminders();

    return () => {
      if (testDelayIntervalRef.current) {
        clearInterval(testDelayIntervalRef.current);
        testDelayIntervalRef.current = null;
      }
    };
  }, []);

  const scheduleTestDelay = async () => {
    if (testScheduleLoading) return;
    setTestScheduleLoading("delay");
    try {
      if (testDelayIntervalRef.current) {
        Alert.alert("Sudah aktif", "Pengingat 5 detik sudah aktif.");
        return;
      }

      const permissionGranted = await requestNotificationPermission();
      if (!permissionGranted) {
        Alert.alert(
          "Izin diperlukan",
          "Aktifkan izin notifikasi untuk menjalankan tes.",
        );
        return;
      }

      testDelayIntervalRef.current = setInterval(() => {
        void sendLocalNotification(
          "Tes Notifikasi 5 Detik",
          "Notifikasi uji AttendUMM.",
        );
      }, 5000);
      setTestDelayId("running-5s-interval");
      Alert.alert("Berhasil", "Tes notifikasi 5 detik diaktifkan.");
    } finally {
      setTestScheduleLoading(null);
    }
  };

  const cancelTestDelay = async () => {
    if (!testDelayIntervalRef.current || testScheduleLoading) return;
    setTestScheduleLoading("cancel-delay");
    try {
      clearInterval(testDelayIntervalRef.current);
      testDelayIntervalRef.current = null;
      setTestDelayId(null);
      Alert.alert("Dibatalkan", "Tes notifikasi 5 detik dihentikan.");
    } finally {
      setTestScheduleLoading(null);
    }
  };

  const scheduleTestNoon = async () => {
    if (testScheduleLoading) return;
    setTestScheduleLoading("noon");
    try {
      if (testNoonId) {
        Alert.alert("Sudah aktif", "Pengingat pukul 12.00 sudah aktif.");
        return;
      }
      const id = await scheduleDailyNotification(
        "Tes Notifikasi Pukul 12.00",
        "Ini adalah notifikasi uji harian AttendUMM.",
        12,
        0,
        { testNotificationType: "daily-noon" },
      );
      if (!id) {
        Alert.alert(
          "Gagal",
          "Notifikasi pukul 12.00 tidak dapat dijadwalkan. Periksa izin notifikasi.",
        );
        return;
      }
      setTestNoonId(id);
      Alert.alert("Berhasil", "Pengingat pukul 12.00 berhasil diaktifkan.");
    } finally {
      setTestScheduleLoading(null);
    }
  };

  const cancelTestNoon = async () => {
    if (!testNoonId || testScheduleLoading) return;
    setTestScheduleLoading("cancel-noon");
    try {
      await cancelLocalNotification(testNoonId);
      setTestNoonId(null);
      Alert.alert(
        "Dibatalkan",
        "Notifikasi harian pukul 12.00 berhasil dibatalkan.",
      );
    } finally {
      setTestScheduleLoading(null);
    }
  };

  const toggleCourseReminder = async (course: Course) => {
    const courseId = String(course.id);
    if (courseId === "TEST-NOTIFICATION") return;
    if (reminderLoading) return;
    setReminderLoading(courseId);

    try {
      const existingId = reminderIds[courseId];
      if (existingId) {
        await cancelLocalNotification(existingId);
        setReminderIds((current) => {
          const updated = { ...current };
          delete updated[courseId];
          return updated;
        });
        return;
      }

      const weekdayMap: Record<string, number> = {
        Minggu: 1,
        Senin: 2,
        Selasa: 3,
        Rabu: 4,
        Kamis: 5,
        Jumat: 6,
        Sabtu: 7,
      };
      const weekday = weekdayMap[course.day];
      const [startHour, startMinute] = course.startTime.split(":").map(Number);
      if (
        !weekday ||
        !Number.isFinite(startHour) ||
        !Number.isFinite(startMinute)
      ) {
        Alert.alert(
          "Jadwal tidak valid",
          "Hari atau jam mata kuliah tidak dapat dibaca.",
        );
        return;
      }

      const reminderDate = new Date();
      reminderDate.setHours(startHour, startMinute - 15, 0, 0);
      const notificationHour = reminderDate.getHours();
      const notificationMinute = reminderDate.getMinutes();

      const notificationId = await scheduleWeeklyNotification(
        `Pengingat ${course.name}`,
        `${course.name} dimulai 15 menit lagi. Bersiap untuk perkuliahan.`,
        weekday,
        notificationHour,
        notificationMinute,
        courseId,
      );

      if (!notificationId) {
        Alert.alert(
          "Pengingat gagal",
          "Periksa izin notifikasi dan jadwal mata kuliah.",
        );
        return;
      }

      setReminderIds((current) => ({ ...current, [courseId]: notificationId }));
    } finally {
      setReminderLoading(null);
    }
  };

  const cancelCourseReminder = async (course: Course) => {
    const courseId = String(course.id);
    const existingId = reminderIds[courseId];
    if (!existingId || reminderLoading) return;

    setReminderLoading(courseId);
    try {
      await cancelLocalNotification(existingId);
      setReminderIds((current) => {
        const updated = { ...current };
        delete updated[courseId];
        return updated;
      });
      Alert.alert(
        "Pengingat dibatalkan",
        `Pengingat ${course.name} berhasil dibatalkan.`,
      );
    } finally {
      setReminderLoading(null);
    }
  };

  const getCourseAttendance = (courseName: string) => {
    const today = getLocalDate();

    const existing = attendance.find((item) => {
      const sameCourse = item.mata_kuliah === courseName;
      const sameDate = item.tanggal
        ? item.tanggal === today
        : new Date(item.created_at).toDateString() ===
          new Date().toDateString();

      return sameCourse && sameDate;
    });

    if (existing) return existing.status;

    const request = leaveRequests.find(
      (item) => item.mata_kuliah === courseName && item.tanggal === today,
    );

    if (request?.status === "Menunggu") return "Menunggu";
    if (request?.status === "Disetujui") return "Izin";
    if (request?.status === "Ditolak") return "Ditolak";

    return null;
  };

  // Simpan Alpha ke database setelah jadwal hari ini berakhir.
  // Jadwal yang sudah memiliki presensi atau izin aktif tidak diubah.
  const syncExpiredAlpha = useCallback(async () => {
    const userId = auth?.session?.user?.id ?? auth?.user?.id;

    if (
      syncingAlpha.current ||
      auth?.role !== "mahasiswa" ||
      !userId ||
      !profile?.nim
    ) {
      return;
    }

    syncingAlpha.current = true;

    try {
      const today = getLocalDate();
      const todayName = getTodayName();
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      const [
        { data: existingRecords, error: attendanceError },
        { data: requests, error: leaveError },
      ] = await Promise.all([
        supabase
          .from("attendance")
          .select("mata_kuliah, status, tanggal, created_at")
          .eq("user_id", userId)
          .eq("tanggal", today),
        supabase
          .from("leave_requests")
          .select("mata_kuliah, status, tanggal")
          .eq("user_id", userId)
          .eq("tanggal", today),
      ]);

      if (attendanceError) throw attendanceError;
      if (leaveError) throw leaveError;

      const todaysCourses = allCourses.filter(
        (course) =>
          course.day === todayName && course.id !== "TEST-NOTIFICATION",
      );
      let insertedCount = 0;

      for (const course of todaysCourses) {
        const [endHour, endMinute] = course.endTime.split(":").map(Number);
        const endMinutes = endHour * 60 + endMinute;

        // Belum waktunya menetapkan Alpha jika jadwal belum selesai.
        if (currentMinutes < endMinutes) continue;

        const hasAttendance = (existingRecords ?? []).some(
          (item) => item.mata_kuliah === course.name,
        );
        if (hasAttendance) continue;

        const courseRequests = (requests ?? []).filter(
          (item) => item.mata_kuliah === course.name,
        );
        const hasActiveLeave = courseRequests.some(
          (item) => item.status === "Menunggu" || item.status === "Disetujui",
        );
        if (hasActiveLeave) continue;

        // Jika tidak ada presensi atau izin aktif (termasuk izin ditolak), catat Alpha.
        await addAttendance(profile.nim, course.name, "Alpha", today);
        insertedCount += 1;
      }

      if (insertedCount > 0) {
        await loadAttendance();
      }
    } catch (error) {
      console.error("Gagal menyinkronkan Alpha:", error);
    } finally {
      syncingAlpha.current = false;
    }
  }, [
    auth?.role,
    auth?.session?.user?.id,
    auth?.user?.id,
    profile?.nim,
    allCourses,
    loadAttendance,
  ]);

  // Jalankan setelah jadwal dan data akun tersedia.
  useEffect(() => {
    if (auth?.role !== "mahasiswa" || !profile?.nim) return;
    void syncExpiredAlpha();
  }, [auth?.role, profile?.nim, syncExpiredAlpha]);

  const handleAttendance = async () => {
    if (!selectedCourse) {
      Alert.alert("Peringatan", "Pilih mata kuliah terlebih dahulu.");
      return;
    }

    // Jadwal uji hanya mengirim local notification; tidak membuat presensi.
    if (selectedCourse.id === "TEST-NOTIFICATION") {
      try {
        setSubmitting(true);
        await sendLocalNotification(
          "Tes Notifikasi AttendUMM",
          "Local notification berhasil dikirim dari dashboard.",
        );
        Alert.alert(
          "Tes Notifikasi",
          "Permintaan notifikasi sudah dikirim. Jika izin diberikan, notifikasi akan tampil di perangkat.",
        );
      } catch (error) {
        console.error("Gagal menjalankan tes notifikasi:", error);
        Alert.alert("Gagal", "Notifikasi tidak berhasil dikirim.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (selectedDay !== getTodayName()) {
      Alert.alert(
        "Tidak Bisa Presensi",
        "Presensi hanya bisa dilakukan pada jadwal hari ini.",
      );
      return;
    }

    if (!profile?.nim) {
      Alert.alert("Gagal", "NIM mahasiswa tidak ditemukan.");
      return;
    }

    if (!isWithinCourseTime(selectedCourse)) {
      Alert.alert(
        "Di Luar Waktu Presensi",
        "Presensi hanya tersedia selama jam perkuliahan berlangsung.",
      );
      return;
    }

    const existingStatus = getCourseAttendance(selectedCourse.name);

    if (existingStatus) {
      Alert.alert(
        "Presensi Tidak Tersedia",
        `Status mata kuliah ini: ${existingStatus}.`,
      );
      return;
    }

    try {
      setSubmitting(true);
      await addAttendance(profile.nim, selectedCourse.name, "Hadir");
      await refreshData();

      Alert.alert(
        "Presensi Berhasil",
        `Presensi ${selectedCourse.name} berhasil disimpan.`,
      );
      setSelectedCourse(null);
    } catch (error) {
      console.error("Gagal menyimpan presensi:", error);
      Alert.alert(
        "Presensi Gagal",
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menyimpan presensi.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaveRequest = async () => {
    if (!selectedCourse) {
      Alert.alert("Peringatan", "Pilih mata kuliah terlebih dahulu.");
      return;
    }

    if (!profile?.nim || !auth?.user?.id) {
      Alert.alert("Gagal", "Data akun mahasiswa tidak ditemukan.");
      return;
    }

    if (!leaveReason.trim()) {
      Alert.alert(
        "Keterangan Kosong",
        "Tuliskan alasan pengajuan terlebih dahulu.",
      );
      return;
    }

    if (selectedDay !== getTodayName()) {
      Alert.alert(
        "Tidak Bisa Mengajukan",
        "Pengajuan hanya bisa dilakukan untuk jadwal hari ini.",
      );
      return;
    }

    const existingStatus = getCourseAttendance(selectedCourse.name);

    if (existingStatus) {
      Alert.alert(
        "Pengajuan Tidak Tersedia",
        `Mata kuliah ini sudah memiliki status: ${existingStatus}.`,
      );
      return;
    }

    try {
      setLeaveSubmitting(true);

      const { error } = await supabase.from("leave_requests").insert({
        user_id: auth.user.id,
        nim: profile.nim,
        mata_kuliah: selectedCourse.name,
        tanggal: getLocalDate(),
        jenis_izin: leaveType,
        alasan: leaveReason.trim(),
        status: "Menunggu",
      });

      if (error) throw error;

      await refreshData();

      Alert.alert(
        "Pengajuan Terkirim",
        "Pengajuan berhasil dikirim dan sedang menunggu persetujuan admin.",
      );

      setShowLeaveForm(false);
      setLeaveReason("");
      setSelectedCourse(null);
    } catch (error) {
      console.error("Gagal mengirim pengajuan:", error);
      Alert.alert(
        "Pengajuan Gagal",
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengirim pengajuan.",
      );
    } finally {
      setLeaveSubmitting(false);
    }
  };

  // Tutup native Modal sidebar terlebih dahulu. Jangan menumpuk dua Modal
  // karena beberapa perangkat Android/iOS dapat kehilangan respons sentuhan.
  const handleLogout = () => {
    if (logoutLoading || logoutOpeningRef.current) return;

    logoutOpeningRef.current = true;
    setLogoutError("");

    // Hentikan animasi sidebar yang mungkin masih berjalan.
    menuTranslateX.stopAnimation();

    // Tutup Modal sidebar secara langsung agar native Modal dilepas.
    setMenuMounted(false);

    if (logoutOpenTimerRef.current) {
      clearTimeout(logoutOpenTimerRef.current);
    }

    // Tunggu proses dismiss native Modal sebelum menampilkan konfirmasi.
    logoutOpenTimerRef.current = setTimeout(() => {
      setLogoutModalVisible(true);
      logoutOpeningRef.current = false;
      logoutOpenTimerRef.current = null;
    }, 350);
  };

  useEffect(() => {
    return () => {
      if (logoutOpenTimerRef.current) {
        clearTimeout(logoutOpenTimerRef.current);
      }
    };
  }, []);

  const confirmLogout = async () => {
    if (logoutLoading) return;

    try {
      setLogoutLoading(true);
      setLogoutError("");

      console.log("[LOGOUT MAHASISWA] Memulai proses logout");

      if (!auth?.signOut) {
        throw new Error("Fungsi logout AuthContext tidak tersedia.");
      }

      await auth.signOut();

      console.log("[LOGOUT MAHASISWA] AuthContext signOut selesai");

      setLogoutModalVisible(false);
      router.replace("/login");
    } catch (error) {
      console.error("[LOGOUT MAHASISWA] Logout gagal:", error);
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat keluar dari akun.",
      );
    } finally {
      setLogoutLoading(false);
    }
  };

  const navigate = (path: "/profil" | "/riwayat" | "/") => {
    closeMenu();
    router.push(path);
  };

  const totalHadir = attendance.filter(
    (item) => item.status === "Hadir",
  ).length;

  const totalIzin = attendance.filter((item) => item.status === "Izin").length;

  const totalAlpha = attendance.filter(
    (item) => item.status === "Alpha",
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
        <Text style={styles.loadingText}>Memuat data AttendUMM...</Text>
      </View>
    );
  }

  // Setelah logout, jangan tampilkan halaman perantara.
  // Arahkan langsung ke halaman login begitu session tidak tersedia.
  if (!auth.session) {
    return <Redirect href="/login" />;
  }

  // Halaman fallback ini hanya untuk session aktif yang profilnya tidak ada.
  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Profil mahasiswa tidak ditemukan.</Text>
        <Pressable
          onPress={() => router.replace("/login")}
          style={styles.primaryButton}
        >
          <Text style={styles.buttonText}>Kembali ke Login</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <LinearGradient
          colors={[C.dark, C.maroon, C.burgundy]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.headerTop}>
            <View style={styles.brandRow}>
              <View style={styles.logo}>
                <Text style={styles.logoText}>A</Text>
              </View>
              <View>
                <Text style={styles.brandName}>AttendUMM</Text>
                <Text style={styles.brandCaption}>STUDENT PORTAL</Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => setShowNotificationPanel(true)}
                style={({ pressed }) => [
                  styles.notificationButton,
                  pressed && styles.menuTogglePressed,
                ]}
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
                style={({ pressed }) => [
                  styles.menuToggleButton,
                  pressed && styles.menuTogglePressed,
                ]}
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
            <Text style={styles.heroTitle}>Selamat datang,</Text>
            <Text style={styles.heroName}>{profile.nama}</Text>
            <Text style={styles.heroDescription}>
              Pantau jadwal dan kehadiran perkuliahanmu di sini.
            </Text>
          </View>

          <View style={styles.heroBottom}>
            <Text style={styles.heroBottomText}>
              PRESENSI DIGITAL MAHASISWA INFORMATIKA UMM
            </Text>
          </View>
        </LinearGradient>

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
                    Informasi aktivitas akun Anda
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
                    const currentUserId =
                      auth?.session?.user?.id ?? auth?.user?.id;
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
                        "Gagal menandai semua notifikasi mahasiswa:",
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
                  Notifikasi tersimpan di akun Anda dan diperbarui realtime saat
                  aplikasi terbuka.
                </Text>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* SIDEBAR */}
        <Modal
          visible={menuMounted}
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
                    <Text style={styles.sidebarBrandCaption}>
                      STUDENT PORTAL
                    </Text>
                  </View>
                </View>

                <Pressable onPress={closeMenu} style={styles.sidebarClose}>
                  <Text style={styles.sidebarCloseText}>×</Text>
                </Pressable>
              </View>

              <View style={styles.sidebarUser}>
                <Text style={styles.sidebarUserLabel}>MAHASISWA</Text>
                <Text style={styles.sidebarUserName}>{profile.nama}</Text>
                <Text style={styles.sidebarUserNim}>{profile.nim || "-"}</Text>
              </View>

              <Text style={styles.sidebarSectionTitle}>MENU NAVIGASI</Text>

              <Pressable
                style={[styles.sidebarItem, styles.sidebarItemActive]}
                onPress={closeMenu}
              >
                <Text style={styles.sidebarItemIcon}>⌂</Text>
                <Text style={styles.sidebarItemTextActive}>Dashboard</Text>
                <View style={styles.sidebarActiveIndicator} />
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => navigate("/riwayat")}
              >
                <Text style={styles.sidebarItemIcon}>▤</Text>
                <Text style={styles.sidebarItemText}>Riwayat Presensi</Text>
              </Pressable>

              <Pressable
                style={styles.sidebarItem}
                onPress={() => navigate("/profil")}
              >
                <Text style={styles.sidebarItemIcon}>◉</Text>
                <Text style={styles.sidebarItemText}>Profil Saya</Text>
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

        <View style={styles.dateBar}>
          <Text style={styles.navDate}>{formatDate(clock)}</Text>
        </View>

        {/* PROFILE INFORMATION */}
        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <Text style={styles.profileAvatarText}>
              {(profile.nama || "M").charAt(0).toUpperCase()}
            </Text>
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.profileLabel}>INFORMASI MAHASISWA</Text>
            <Text style={styles.profileName}>{profile.nama}</Text>
            <Text style={styles.profileDetail}>NIM: {profile.nim || "-"}</Text>
            <Pressable
              onPress={handleReadClipboard}
              style={{
                backgroundColor: C.soft,
                padding: 10,
                borderRadius: 8,
                marginTop: 8,
                alignSelf: "flex-start",
              }}
            >
              <Text style={{ color: C.maroon, fontWeight: "600" }}>
                Ambil NIM dari Clipboard
              </Text>
            </Pressable>

            {nimClipboard !== "" && (
              <Text style={styles.profileDetail}>
                Hasil Clipboard: {nimClipboard}
              </Text>
            )}
            <Text style={styles.profileDetail}>
              Program Studi: {profile.prodi || "-"}
            </Text>
          </View>
        </View>

        {/* ATTENDANCE SUMMARY */}
        <View style={styles.sectionHeading}>
          <View style={styles.sectionMark} />
          <Text style={styles.sectionTitle}>Ringkasan Presensi</Text>
        </View>

        <View style={styles.summaryContainer}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{totalHadir}</Text>
            <Text style={styles.summaryLabel}>Hadir</Text>
            <View style={[styles.summaryDot, { backgroundColor: C.green }]} />
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{totalIzin}</Text>
            <Text style={styles.summaryLabel}>Izin</Text>
            <View style={[styles.summaryDot, { backgroundColor: C.yellow }]} />
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{totalAlpha}</Text>
            <Text style={styles.summaryLabel}>Alpha</Text>
            <View style={[styles.summaryDot, { backgroundColor: C.red }]} />
          </View>
        </View>

        {/* PERCENTAGE */}
        <View style={styles.percentageCard}>
          <View style={styles.percentageHeader}>
            <View>
              <Text style={styles.percentageTitle}>Persentase Kehadiran</Text>
              <Text style={styles.percentageSubtitle}>
                Total catatan presensi
              </Text>
            </View>
            <Text style={styles.percentageNumber}>{percentage}%</Text>
          </View>

          <View style={styles.progressBackground}>
            <View style={[styles.progressFill, { width: `${percentage}%` }]} />
          </View>
        </View>

        {/* SCHEDULE */}
        <View style={styles.card}>
          <View style={styles.sectionHeading}>
            <View style={styles.sectionMark} />
            <Text style={styles.sectionTitle}>Presensi Perkuliahan</Text>
          </View>

          <Text style={styles.cardDescription}>
            Pilih jadwal mata kuliah untuk melihat status dan melakukan
            presensi.
          </Text>

          <View style={styles.todayInfo}>
            <Text style={styles.todayInfoLabel}>HARI INI</Text>
            <Text style={styles.todayInfoValue}>{getTodayName()}</Text>
          </View>

          <Text style={styles.label}>Pilih Hari Perkuliahan</Text>

          <View style={styles.dayContainer}>
            {days.map((day) => {
              const active = selectedDay === day;
              const today = getTodayName() === day;

              return (
                <Pressable
                  key={day}
                  style={[styles.dayButton, active && styles.selectedDayButton]}
                  onPress={() => handleDaySelect(day)}
                >
                  <Text
                    style={[styles.dayText, active && styles.selectedDayText]}
                  >
                    {day.substring(0, 3)}
                  </Text>
                  {today && (
                    <View
                      style={[
                        styles.dayIndicator,
                        active && styles.activeDayIndicator,
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.scheduleTitleRow}>
            <Text style={styles.label}>Jadwal Hari {selectedDay}</Text>
            <Text style={styles.courseCount}>
              {coursesByDay.length} Mata Kuliah
            </Text>
          </View>

          {coursesByDay.length === 0 ? (
            <View style={styles.emptySchedule}>
              <Text style={styles.emptyScheduleIcon}>▤</Text>
              <Text style={styles.emptyScheduleTitle}>Tidak Ada Jadwal</Text>
              <Text style={styles.emptyScheduleText}>
                Tidak ada mata kuliah yang terdaftar pada hari ini.
              </Text>
            </View>
          ) : (
            coursesByDay.map((course) => {
              const selected = selectedCourse?.id === course.id;
              const isToday = selectedDay === getTodayName();
              const timeStatus = getCourseTimeStatus(course);
              const attendanceStatus = getCourseAttendance(course.name);

              const displayStatus =
                attendanceStatus ??
                (isToday
                  ? timeStatus === "Selesai"
                    ? "Alpha"
                    : timeStatus
                  : "Jadwal");

              return (
                <View
                  key={course.id}
                  style={[
                    styles.courseCard,
                    selected && styles.selectedCourseCard,
                  ]}
                >
                  <Pressable onPress={() => handleCourseSelect(course)}>
                    <View style={styles.courseTopRow}>
                      <View style={styles.courseNameContainer}>
                        <Text
                          style={[
                            styles.courseName,
                            selected && styles.selectedCourseName,
                          ]}
                        >
                          {course.name}
                        </Text>
                        <Text style={styles.courseTime}>{course.time}</Text>
                      </View>

                      <View
                        style={[
                          styles.statusBadge,
                          displayStatus === "Hadir" && styles.presentBadge,
                          displayStatus === "Izin" && styles.permitBadge,
                          displayStatus === "Alpha" && styles.alphaBadge,
                          displayStatus === "Menunggu" && styles.pendingBadge,
                          displayStatus === "Ditolak" && styles.rejectedBadge,
                          !displayStatus && styles.notTodayBadge,
                        ]}
                      >
                        <Text style={styles.statusBadgeText}>
                          {displayStatus}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.courseInfoRow}>
                      <Text style={styles.courseInfo}>
                        Kelas {course.className}
                      </Text>
                      <Text style={styles.courseInfo}>{course.room}</Text>
                    </View>

                    {selected && (
                      <Text style={styles.selectedIndicator}>
                        MATA KULIAH DIPILIH
                      </Text>
                    )}
                  </Pressable>
                  {String(course.id) !== "TEST-NOTIFICATION" && (
                    <View
                      style={{ flexDirection: "row", gap: 8, marginTop: 12 }}
                    >
                      <Pressable
                        onPress={() => void toggleCourseReminder(course)}
                        disabled={
                          !!reminderIds[String(course.id)] ||
                          reminderLoading === String(course.id)
                        }
                        style={{
                          flex: 1,
                          paddingVertical: 10,
                          paddingHorizontal: 10,
                          borderRadius: 10,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: C.soft,
                          borderWidth: 1,
                          borderColor: C.border,
                          opacity:
                            reminderIds[String(course.id)] ||
                            reminderLoading === String(course.id)
                              ? 0.5
                              : 1,
                        }}
                      >
                        <Text
                          style={{
                            color: C.maroon,
                            fontWeight: "700",
                            textAlign: "center",
                          }}
                        >
                          {reminderLoading === String(course.id)
                            ? "Memproses..."
                            : reminderIds[String(course.id)]
                              ? "Pengingat Aktif"
                              : "Aktifkan Pengingat"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void cancelCourseReminder(course)}
                        disabled={
                          !reminderIds[String(course.id)] ||
                          reminderLoading === String(course.id)
                        }
                        style={{
                          flex: 1,
                          paddingVertical: 10,
                          paddingHorizontal: 10,
                          borderRadius: 10,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: reminderIds[String(course.id)]
                            ? C.greenBg
                            : C.soft,
                          borderWidth: 1,
                          borderColor: reminderIds[String(course.id)]
                            ? C.green
                            : C.border,
                          opacity:
                            !reminderIds[String(course.id)] ||
                            reminderLoading === String(course.id)
                              ? 0.5
                              : 1,
                        }}
                      >
                        <Text
                          style={{
                            color: reminderIds[String(course.id)]
                              ? C.green
                              : C.muted,
                            fontWeight: "700",
                            textAlign: "center",
                          }}
                        >
                          {reminderLoading === String(course.id)
                            ? "Memproses..."
                            : "Cancel Pengingat"}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })
          )}

          {/* SELECTED COURSE */}
          {selectedCourse && (
            <View style={styles.actionBox}>
              <Text style={styles.actionEyebrow}>DETAIL PERKULIAHAN</Text>
              <Text style={styles.actionTitle}>{selectedCourse.name}</Text>
              <Text style={styles.actionSubtitle}>
                {selectedCourse.time} · Kelas {selectedCourse.className} ·{" "}
                {selectedCourse.room}
              </Text>

              {selectedCourse.id === "TEST-NOTIFICATION" ? (
                <>
                  <Pressable
                    style={[
                      styles.primaryButton,
                      submitting && styles.disabledButton,
                    ]}
                    onPress={handleAttendance}
                    disabled={submitting}
                  >
                    <Text style={styles.buttonText}>
                      {submitting
                        ? "MENGIRIM NOTIFIKASI..."
                        : "TES NOTIFIKASI LANGSUNG"}
                    </Text>
                  </Pressable>

                  <Text
                    style={{
                      color: C.text,
                      fontWeight: "700",
                      marginTop: 18,
                      marginBottom: 8,
                    }}
                  >
                    TES NOTIFIKASI SETIAP 5 DETIK
                  </Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Pressable
                      onPress={() => void scheduleTestDelay()}
                      disabled={!!testDelayId || !!testScheduleLoading}
                      style={{
                        flex: 1,
                        paddingVertical: 11,
                        borderRadius: 10,
                        alignItems: "center",
                        backgroundColor: C.soft,
                        borderWidth: 1,
                        borderColor: C.border,
                        opacity: testDelayId || testScheduleLoading ? 0.5 : 1,
                      }}
                    >
                      <Text
                        style={{
                          color: C.maroon,
                          fontWeight: "700",
                          textAlign: "center",
                        }}
                      >
                        {testScheduleLoading === "delay"
                          ? "Memproses..."
                          : testDelayId
                            ? "Aktif 5 Detik"
                            : "Aktifkan 5 Detik"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void cancelTestDelay()}
                      disabled={!testDelayId || !!testScheduleLoading}
                      style={{
                        flex: 1,
                        paddingVertical: 11,
                        borderRadius: 10,
                        alignItems: "center",
                        backgroundColor: testDelayId ? C.greenBg : C.soft,
                        borderWidth: 1,
                        borderColor: testDelayId ? C.green : C.border,
                        opacity: !testDelayId || testScheduleLoading ? 0.5 : 1,
                      }}
                    >
                      <Text
                        style={{
                          color: testDelayId ? C.green : C.muted,
                          fontWeight: "700",
                          textAlign: "center",
                        }}
                      >
                        {testScheduleLoading === "cancel-delay"
                          ? "Memproses..."
                          : "Cancel 5 Detik"}
                      </Text>
                    </Pressable>
                  </View>

                  <Text
                    style={{
                      color: C.text,
                      fontWeight: "700",
                      marginTop: 18,
                      marginBottom: 8,
                    }}
                  >
                    TES NOTIFIKASI PUKUL 12.00
                  </Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Pressable
                      onPress={() => void scheduleTestNoon()}
                      disabled={!!testNoonId || !!testScheduleLoading}
                      style={{
                        flex: 1,
                        paddingVertical: 11,
                        borderRadius: 10,
                        alignItems: "center",
                        backgroundColor: C.soft,
                        borderWidth: 1,
                        borderColor: C.border,
                        opacity: testNoonId || testScheduleLoading ? 0.5 : 1,
                      }}
                    >
                      <Text
                        style={{
                          color: C.maroon,
                          fontWeight: "700",
                          textAlign: "center",
                        }}
                      >
                        {testScheduleLoading === "noon"
                          ? "Memproses..."
                          : testNoonId
                            ? "Aktif 12.00"
                            : "Aktifkan 12.00"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void cancelTestNoon()}
                      disabled={!testNoonId || !!testScheduleLoading}
                      style={{
                        flex: 1,
                        paddingVertical: 11,
                        borderRadius: 10,
                        alignItems: "center",
                        backgroundColor: testNoonId ? C.greenBg : C.soft,
                        borderWidth: 1,
                        borderColor: testNoonId ? C.green : C.border,
                        opacity: !testNoonId || testScheduleLoading ? 0.5 : 1,
                      }}
                    >
                      <Text
                        style={{
                          color: testNoonId ? C.green : C.muted,
                          fontWeight: "700",
                          textAlign: "center",
                        }}
                      >
                        {testScheduleLoading === "cancel-noon"
                          ? "Memproses..."
                          : "Cancel 12.00"}
                      </Text>
                    </Pressable>
                  </View>

                  {/* REMOTE PUSH TOKEN REGISTRATION */}
                  <Text
                    style={{
                      color: C.text,
                      fontWeight: "700",
                      marginTop: 22,
                      marginBottom: 8,
                    }}
                  >
                    REMOTE PUSH NOTIFICATION
                  </Text>
                  <View
                    style={{
                      backgroundColor: C.softCream,
                      borderWidth: 1,
                      borderColor: C.border,
                      borderRadius: 12,
                      padding: 12,
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <Text style={{ color: C.text, fontWeight: "600" }}>
                        Status Token
                      </Text>
                      <View
                        style={{
                          backgroundColor: expoPushToken
                            ? C.greenBg
                            : C.yellowBg,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 20,
                        }}
                      >
                        <Text
                          style={{
                            color: expoPushToken ? C.green : C.yellow,
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                        >
                          {expoPushToken ? "Terdaftar" : "Belum terdaftar"}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ color: C.muted, fontSize: 12 }}>
                      Expo Push Token perangkat ini
                    </Text>
                    <View
                      style={{
                        backgroundColor: C.white,
                        borderWidth: 1,
                        borderColor: C.border,
                        borderRadius: 8,
                        padding: 10,
                      }}
                    >
                      <Text
                        selectable
                        style={{ color: C.text, fontSize: 11, lineHeight: 17 }}
                      >
                        {expoPushToken ??
                          "Token belum tersedia. Daftarkan perangkat terlebih dahulu."}
                      </Text>
                    </View>
                    {pushTokenError ? (
                      <Text style={{ color: C.red, fontSize: 11 }}>
                        {pushTokenError}
                      </Text>
                    ) : null}
                    <Pressable
                      onPress={() => void handleRegisterPushToken()}
                      disabled={pushTokenLoading}
                      style={{
                        paddingVertical: 11,
                        borderRadius: 10,
                        alignItems: "center",
                        backgroundColor: C.maroon,
                        opacity: pushTokenLoading ? 0.6 : 1,
                      }}
                    >
                      <Text style={{ color: C.white, fontWeight: "700" }}>
                        {pushTokenLoading
                          ? "Mendaftarkan..."
                          : expoPushToken
                            ? "Perbarui / Daftarkan Token"
                            : "Daftarkan Push Token"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleCopyPushToken()}
                      disabled={!expoPushToken}
                      style={{
                        paddingVertical: 11,
                        borderRadius: 10,
                        alignItems: "center",
                        backgroundColor: C.soft,
                        borderWidth: 1,
                        borderColor: C.border,
                        opacity: expoPushToken ? 1 : 0.5,
                      }}
                    >
                      <Text style={{ color: C.maroon, fontWeight: "700" }}>
                        Salin Token
                      </Text>
                    </Pressable>
                  </View>
                </>
              ) : getCourseAttendance(selectedCourse.name) ? (
                <View style={styles.alreadyStatusBox}>
                  <Text style={styles.alreadyStatusText}>
                    Status: {getCourseAttendance(selectedCourse.name)}
                  </Text>
                  <Text style={styles.alreadyStatusDescription}>
                    Mata kuliah ini sudah memiliki catatan kehadiran atau
                    pengajuan izin.
                  </Text>
                </View>
              ) : selectedDay !== getTodayName() ? (
                <View style={styles.infoBox}>
                  <Text style={styles.infoText}>
                    Kamu hanya dapat melakukan presensi pada jadwal hari ini.
                  </Text>
                </View>
              ) : (
                <>
                  {isWithinCourseTime(selectedCourse) ? (
                    <Pressable
                      style={[
                        styles.primaryButton,
                        submitting && styles.disabledButton,
                      ]}
                      onPress={handleAttendance}
                      disabled={submitting}
                    >
                      <Text style={styles.buttonText}>
                        {submitting ? "MENYIMPAN..." : "ABSEN SEKARANG"}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={styles.infoBox}>
                      <Text style={styles.infoText}>
                        {getCourseTimeStatus(selectedCourse) === "Belum dimulai"
                          ? "Presensi belum dibuka. Tunggu sampai jam perkuliahan dimulai."
                          : "Waktu presensi sudah berakhir."}
                      </Text>
                    </View>
                  )}
                </>
              )}
            </View>
          )}
        </View>

        {/* ATTENDANCE HISTORY */}
        <View style={styles.card}>
          <View style={styles.sectionHeading}>
            <View style={styles.sectionMark} />
            <Text style={styles.sectionTitle}>Riwayat Presensi</Text>
          </View>

          {attendance.length === 0 ? (
            <Text style={styles.emptyText}>Belum ada riwayat presensi.</Text>
          ) : (
            attendance.map((item) => (
              <View key={item.id} style={styles.historyRow}>
                <View style={styles.historyInfo}>
                  <Text style={styles.historySubject}>{item.mata_kuliah}</Text>
                  <Text style={styles.historyDate}>
                    {new Date(item.created_at).toLocaleString("id-ID")}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.historyStatus,
                    item.status === "Hadir" && styles.statusPresent,
                    item.status === "Izin" && styles.statusPermit,
                    item.status === "Alpha" && styles.statusAbsent,
                  ]}
                >
                  {item.status}
                </Text>
              </View>
            ))
          )}

          <Pressable
            style={styles.outlineButton}
            onPress={refreshData}
            disabled={loading}
          >
            <Text style={styles.outlineButtonText}>
              {loading ? "MEMUAT..." : "REFRESH RIWAYAT"}
            </Text>
          </Pressable>
        </View>

        {/* LEAVE HISTORY */}
        <View style={styles.card}>
          <View style={styles.sectionHeading}>
            <View style={styles.sectionMark} />
            <Text style={styles.sectionTitle}>Pengajuan Sakit / Izin</Text>
          </View>

          <Text style={styles.cardDescription}>
            Buat pengajuan sakit atau izin dengan melampirkan surat keterangan
            dalam format PDF, JPG, atau PNG.
          </Text>

          <Pressable
            style={styles.primaryButton}
            onPress={() => router.push("/surat")}
          >
            <Text style={styles.buttonText}>+ UNGGAH SURAT IZIN / SAKIT</Text>
          </Pressable>

          {leaveRequests.length === 0 ? (
            <View style={styles.leaveEmptyState}>
              <Text style={styles.leaveEmptyTitle}>Belum ada pengajuan</Text>
              <Text style={styles.leaveEmptyDescription}>
                Pengajuan sakit atau izin yang kamu kirim akan tampil di sini
                beserta statusnya.
              </Text>
            </View>
          ) : (
            leaveRequests.map((item) => {
              const status = item.status || "Menunggu";
              return (
                <View key={item.id} style={styles.leaveHistoryCard}>
                  <View style={styles.leaveHistoryMain}>
                    <Text style={styles.historySubject}>
                      {item.mata_kuliah || "Mata kuliah"} ·{" "}
                      {item.jenis_izin || "Pengajuan"}
                    </Text>
                    <Text style={styles.historyDate}>
                      {item.alasan || "Tidak ada keterangan"}
                    </Text>
                    <Text style={styles.historyDate}>
                      Tanggal pengajuan: {item.tanggal || "-"}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.leaveStatusBadge,
                      status === "Disetujui" && styles.leaveStatusApproved,
                      status === "Menunggu" && styles.leaveStatusPending,
                      status === "Ditolak" && styles.leaveStatusRejected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.leaveStatusText,
                        status === "Disetujui" &&
                          styles.leaveStatusTextApproved,
                        status === "Menunggu" && styles.leaveStatusTextPending,
                        status === "Ditolak" && styles.leaveStatusTextRejected,
                      ]}
                    >
                      {status === "Menunggu" ? "Menunggu" : status}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* FOOTER */}
        <View style={styles.footer}>
          <View style={styles.footerInner}>
            <View style={styles.footerTop}>
              <View style={styles.footerBrandRow}>
                <View style={styles.footerLogo}>
                  <Text style={styles.footerLogoText}>A</Text>
                </View>
                <View>
                  <Text style={styles.footerBrand}>AttendUMM</Text>
                  <Text style={styles.footerDescription}>Student Portal</Text>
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
        <View style={styles.modalOverlay}>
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
                style={({ pressed }) => [
                  styles.cancelLogoutButton,
                  pressed && styles.modalButtonPressed,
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
                  pressed && styles.modalButtonPressed,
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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.cream,
  },
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 40,
    width: "100%",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: C.cream,
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    color: C.muted,
    fontSize: 15,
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
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.17)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  logoText: {
    fontSize: 28,
    color: C.white,
    fontWeight: "900",
  },
  brandName: {
    color: C.white,
    fontSize: 22,
    fontWeight: "900",
  },
  brandCaption: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.6,
    marginTop: 3,
  },
  menuToggleButton: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  menuTogglePressed: {
    backgroundColor: "rgba(255,255,255,0.28)",
    transform: [{ scale: 0.96 }],
  },
  menuToggleIcon: {
    color: C.white,
    fontSize: 26,
    fontWeight: "700",
  },
  heroBody: {
    marginTop: 32,
  },
  heroEyebrow: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 14,
  },
  heroTitle: {
    color: C.white,
    fontSize: 30,
    fontWeight: "700",
  },
  heroName: {
    color: C.white,
    fontSize: 34,
    fontWeight: "900",
    marginTop: 4,
  },
  heroDescription: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 16,
    lineHeight: 24,
    marginTop: 14,
  },
  heroBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.2)",
    marginTop: 30,
    paddingTop: 16,
  },
  heroBottomText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1,
    flexWrap: "wrap",
    flexShrink: 1,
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
    backgroundColor: "rgba(30,10,17,0.48)",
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
  sidebarUserNim: {
    color: C.muted,
    fontSize: 14,
    marginTop: 4,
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
  sidebarItemActive: {
    backgroundColor: C.cream,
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
  sidebarItemTextActive: {
    flex: 1,
    color: C.maroon,
    fontSize: 16,
    fontWeight: "900",
  },
  sidebarActiveIndicator: {
    width: 4,
    height: 26,
    borderRadius: 5,
    backgroundColor: C.maroon,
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

  dateBar: {
    alignItems: "flex-end",
    marginBottom: 16,
    paddingHorizontal: 3,
  },
  navDate: {
    color: C.muted,
    fontSize: 14,
    fontWeight: "600",
  },

  // PROFILE
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 18,
    padding: 22,
    marginBottom: 26,
    borderWidth: 1,
    borderColor: C.border,
  },
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: C.soft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 18,
  },
  profileAvatarText: {
    color: C.maroon,
    fontSize: 30,
    fontWeight: "900",
  },
  profileInfo: {
    flex: 1,
  },
  profileLabel: {
    color: C.burgundy,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.1,
    marginBottom: 7,
  },
  profileName: {
    color: C.text,
    fontSize: 19,
    fontWeight: "800",
  },
  profileDetail: {
    color: C.muted,
    fontSize: 15,
    marginTop: 5,
  },

  // SECTION
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginBottom: 15,
  },
  sectionMark: {
    width: 5,
    height: 26,
    borderRadius: 5,
    backgroundColor: C.maroon,
  },
  sectionTitle: {
    color: C.dark,
    fontSize: 22,
    fontWeight: "900",
  },
  summaryContainer: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: C.border,
  },
  summaryNumber: {
    color: C.dark,
    fontSize: 34,
    fontWeight: "900",
  },
  summaryLabel: {
    color: C.muted,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 4,
  },
  summaryDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginTop: 14,
  },
  percentageCard: {
    backgroundColor: C.white,
    borderRadius: 17,
    padding: 22,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: C.border,
  },
  percentageHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  percentageTitle: {
    color: C.text,
    fontSize: 18,
    fontWeight: "800",
  },
  percentageSubtitle: {
    color: C.muted,
    fontSize: 14,
    marginTop: 4,
  },
  percentageNumber: {
    color: C.maroon,
    fontSize: 34,
    fontWeight: "900",
  },
  progressBackground: {
    height: 12,
    backgroundColor: C.soft,
    borderRadius: 10,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: C.maroon,
    borderRadius: 10,
  },

  // CARD
  card: {
    backgroundColor: C.white,
    borderRadius: 19,
    padding: 24,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardDescription: {
    color: C.muted,
    fontSize: 15,
    lineHeight: 23,
    marginTop: -4,
    marginBottom: 18,
  },
  todayInfo: {
    backgroundColor: C.softCream,
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22,
    borderWidth: 1,
    borderColor: C.border,
  },
  todayInfoLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  todayInfoValue: {
    color: C.maroon,
    fontSize: 17,
    fontWeight: "800",
  },
  label: {
    color: C.text,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },

  // DAY SELECTOR
  dayContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 24,
  },
  dayButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 15,
    backgroundColor: C.softCream,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  selectedDayButton: {
    backgroundColor: C.maroon,
    borderColor: C.maroon,
  },
  dayText: {
    color: C.text,
    fontWeight: "700",
    fontSize: 15,
  },
  selectedDayText: {
    color: C.white,
  },
  dayIndicator: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: C.burgundy,
    marginTop: 6,
  },
  activeDayIndicator: {
    backgroundColor: C.white,
  },
  scheduleTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  courseCount: {
    color: C.burgundy,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 12,
  },

  // COURSE
  courseCard: {
    backgroundColor: C.softCream,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    padding: 20,
    marginBottom: 12,
  },
  selectedCourseCard: {
    backgroundColor: "#F5EAEC",
    borderColor: C.maroon,
    borderWidth: 1.5,
  },
  courseTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  courseNameContainer: {
    flex: 1,
  },
  courseName: {
    color: C.text,
    fontSize: 18,
    fontWeight: "800",
  },
  selectedCourseName: {
    color: C.maroon,
  },
  courseTime: {
    color: C.muted,
    fontSize: 15,
    marginTop: 7,
  },
  courseInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  courseInfo: {
    color: C.muted,
    fontSize: 14,
  },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 7,
    backgroundColor: C.burgundy,
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: "800",
    color: C.white,
  },
  presentBadge: {
    backgroundColor: C.green,
  },
  permitBadge: {
    backgroundColor: C.yellow,
  },
  alphaBadge: {
    backgroundColor: C.red,
  },
  pendingBadge: {
    backgroundColor: C.yellow,
  },
  rejectedBadge: {
    backgroundColor: C.red,
  },
  notTodayBadge: {
    backgroundColor: "#8A7B78",
  },
  selectedIndicator: {
    marginTop: 12,
    color: C.maroon,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  emptySchedule: {
    backgroundColor: C.softCream,
    borderRadius: 14,
    padding: 30,
    alignItems: "center",
  },
  emptyScheduleIcon: {
    fontSize: 36,
    color: C.burgundy,
    marginBottom: 10,
  },
  emptyScheduleTitle: {
    color: C.text,
    fontSize: 18,
    fontWeight: "800",
  },
  emptyScheduleText: {
    color: C.muted,
    textAlign: "center",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 7,
  },

  // ACTIONS
  actionBox: {
    marginTop: 12,
    padding: 22,
    backgroundColor: C.softCream,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
  },
  actionEyebrow: {
    color: C.burgundy,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  actionTitle: {
    color: C.text,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 7,
  },
  actionSubtitle: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 6,
    marginBottom: 16,
  },
  primaryButton: {
    backgroundColor: C.maroon,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: C.white,
    fontWeight: "800",
    fontSize: 15,
    letterSpacing: 0.5,
  },
  disabledButton: {
    opacity: 0.55,
  },
  leaveButton: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.maroon,
    paddingVertical: 17,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 12,
  },
  leaveButtonText: {
    color: C.maroon,
    fontWeight: "800",
    fontSize: 14,
  },
  infoBox: {
    backgroundColor: C.yellowBg,
    borderRadius: 11,
    padding: 16,
  },
  infoText: {
    color: "#805D26",
    fontSize: 14,
    lineHeight: 22,
  },
  alreadyStatusBox: {
    backgroundColor: C.greenBg,
    padding: 16,
    borderRadius: 11,
  },
  alreadyStatusText: {
    color: C.green,
    fontWeight: "800",
    fontSize: 16,
  },
  alreadyStatusDescription: {
    color: C.muted,
    fontSize: 14,
    marginTop: 6,
    lineHeight: 21,
  },

  // LEAVE FORM
  leaveForm: {
    marginTop: 20,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  formTitle: {
    color: C.maroon,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 16,
  },
  leaveTypeContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
  },
  leaveTypeButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
  },
  selectedLeaveType: {
    backgroundColor: C.maroon,
    borderColor: C.maroon,
  },
  leaveTypeText: {
    color: C.text,
    fontWeight: "700",
    fontSize: 15,
  },
  selectedLeaveTypeText: {
    color: C.white,
  },
  reasonInput: {
    minHeight: 120,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 11,
    padding: 16,
    color: C.text,
    fontSize: 15,
    marginBottom: 12,
  },
  formNote: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 16,
  },

  // HISTORY
  emptyText: {
    color: C.muted,
    paddingVertical: 14,
    fontSize: 15,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  historyInfo: {
    flex: 1,
    paddingRight: 12,
  },
  historySubject: {
    color: C.text,
    fontWeight: "700",
    fontSize: 16,
  },
  historyDate: {
    color: C.muted,
    fontSize: 14,
    marginTop: 5,
    lineHeight: 21,
  },
  historyStatus: {
    fontWeight: "800",
    fontSize: 15,
  },
  statusPresent: {
    color: C.green,
  },
  statusPermit: {
    color: C.yellow,
  },
  statusAbsent: {
    color: C.red,
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: C.maroon,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 11,
    alignItems: "center",
    marginTop: 18,
  },
  outlineButtonText: {
    color: C.maroon,
    fontWeight: "800",
    fontSize: 14,
  },

  // FOOTER
  footer: {
    marginTop: 8,
    marginBottom: 5,
  },
  footerInner: {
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

  // LOGOUT MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(35,15,20,0.62)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  logoutModal: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: C.white,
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
    backgroundColor: C.soft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  logoutModalIcon: {
    color: C.maroon,
    fontSize: 32,
    fontWeight: "900",
  },
  logoutModalTitle: {
    color: C.dark,
    fontSize: 23,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 10,
  },
  logoutModalDescription: {
    color: C.muted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 24,
  },
  logoutErrorBox: {
    width: "100%",
    backgroundColor: C.redBg,
    borderRadius: 11,
    padding: 13,
    marginBottom: 16,
  },
  logoutErrorText: {
    color: C.red,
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
    backgroundColor: C.cream,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelLogoutText: {
    color: C.text,
    fontSize: 15,
    fontWeight: "800",
  },
  confirmLogoutButton: {
    flex: 1,
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 13,
    backgroundColor: C.maroon,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmLogoutText: {
    color: C.white,
    fontSize: 15,
    fontWeight: "800",
  },
  modalButtonPressed: {
    opacity: 0.78,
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
    fontSize: 25,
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
    backgroundColor: C.softCream,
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
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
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
  leaveHistoryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    padding: 16,
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: C.softCream,
    borderWidth: 1,
    borderColor: C.border,
  },
  leaveHistoryMain: { flex: 1, gap: 5 },
  leaveEmptyState: {
    marginTop: 14,
    padding: 18,
    borderRadius: 14,
    backgroundColor: C.softCream,
    borderWidth: 1,
    borderColor: C.border,
  },
  leaveEmptyTitle: { color: C.text, fontSize: 15, fontWeight: "900" },
  leaveEmptyDescription: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },
  leaveStatusBadge: {
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignSelf: "center",
  },
  leaveStatusPending: { backgroundColor: C.yellowBg },
  leaveStatusApproved: { backgroundColor: C.greenBg },
  leaveStatusRejected: { backgroundColor: C.redBg },
  leaveStatusText: { fontSize: 12, fontWeight: "900" },
  leaveStatusTextPending: { color: C.yellow },
  leaveStatusTextApproved: { color: C.green },
  leaveStatusTextRejected: { color: C.red },
});
