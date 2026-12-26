
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useContext, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AuthContext } from "../contexts/AuthContext";
import { supabase } from "../services/supabase";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
};

const C = {
  maroon: "#641E32",
  dark: "#421321",
  cream: "#F7F1E8",
  white: "#FFFFFF",
  text: "#382D2D",
  muted: "#897B77",
  border: "#E9DED8",
  soft: "#F3E8E9",
  green: "#287A50",
  red: "#B42318",
};

export default function PushScreen() {
  const router = useRouter();
  const auth = useContext(AuthContext);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [markingAll, setMarkingAll] = useState(false);

  const userId = auth?.session?.user?.id ?? auth?.user?.id;

  const loadNotifications = useCallback(async () => {
    if (!userId || auth?.role !== "mahasiswa") {
      setNotifications([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, message, type, is_read, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        throw error;
      }

      setNotifications((data ?? []) as NotificationItem[]);
    } catch (error) {
      console.error("[PUSH] Gagal mengambil notifikasi:", error);

      Alert.alert(
        "Gagal",
        "Notifikasi tidak dapat dimuat. Periksa koneksi internet Anda.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, auth?.role]);

  useFocusEffect(
    useCallback(() => {
      if (!auth || auth.loading) {
        return;
      }

      if (!auth.session || !auth.user) {
        router.replace("/login");
        setLoading(false);
        return;
      }

      if (auth.role !== "mahasiswa") {
        router.replace("/login");
        setLoading(false);
        return;
      }

      setLoading(true);
      void loadNotifications();
    }, [
      auth?.loading,
      auth?.session,
      auth?.user,
      auth?.role,
      loadNotifications,
      router,
    ]),
  );

  const refresh = useCallback(() => {
    if (refreshing) return;

    setRefreshing(true);
    void loadNotifications();
  }, [loadNotifications, refreshing]);

  const markAsRead = async (notificationId: string) => {
    if (!userId) return;

    const current = notifications.find(
      (item) => item.id === notificationId,
    );

    if (!current || current.is_read) return;

    try {
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notificationId)
        .eq("user_id", userId)
        .eq("is_read", false)
        .select("id");

      if (error) throw error;

      if (!data || data.length === 0) {
        const { data: check, error: checkError } = await supabase
          .from("notifications")
          .select("id, is_read")
          .eq("id", notificationId)
          .eq("user_id", userId)
          .maybeSingle();

        if (checkError) throw checkError;

        if (!check?.is_read) {
          throw new Error(
            "Status notifikasi gagal diperbarui. Periksa policy UPDATE Supabase.",
          );
        }
      }

      setNotifications((items) =>
        items.map((item) =>
          item.id === notificationId
            ? { ...item, is_read: true }
            : item,
        ),
      );
    } catch (error) {
      console.error("[PUSH] Gagal memperbarui notifikasi:", error);

      Alert.alert(
        "Gagal",
        error instanceof Error
          ? error.message
          : "Notifikasi gagal ditandai sebagai dibaca.",
      );
    }
  };

  const markAllAsRead = async () => {
    if (!userId || markingAll) return;

    const unreadIds = notifications
      .filter((item) => !item.is_read)
      .map((item) => item.id);

    if (unreadIds.length === 0) return;

    setMarkingAll(true);

    try {
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .in("id", unreadIds)
        .eq("is_read", false)
        .select("id");

      if (error) throw error;

      const updatedIds = new Set(
        (data ?? []).map((item) => item.id),
      );

      setNotifications((items) =>
        items.map((item) =>
          updatedIds.has(item.id)
            ? { ...item, is_read: true }
            : item,
        ),
      );

      if (updatedIds.size !== unreadIds.length) {
        Alert.alert(
          "Informasi",
          "Sebagian notifikasi belum berhasil diperbarui. Periksa policy UPDATE Supabase.",
        );
      }
    } catch (error) {
      console.error("[PUSH] Gagal menandai semua notifikasi:", error);

      Alert.alert(
        "Gagal",
        error instanceof Error
          ? error.message
          : "Tidak dapat memperbarui semua notifikasi.",
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = notifications.filter(
    (item) => !item.is_read,
  ).length;

  const visibleNotifications =
    filter === "unread"
      ? notifications.filter((item) => !item.is_read)
      : notifications;

  const formatDate = (date: string) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "-";
    }

    return parsedDate.toLocaleString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (!auth || auth.loading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.maroon} />
        <Text style={styles.muted}>Memuat notifikasi...</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>

        <View style={styles.headerTitle}>
          <Text style={styles.title}>Notifikasi</Text>
          <Text style={styles.subtitle}>
            Semua informasi dan pemberitahuan akun Anda
          </Text>
        </View>
      </View>

      <View style={styles.summary}>
        <View>
          <Text style={styles.summaryLabel}>
            Total notifikasi
          </Text>
          <Text style={styles.summaryNumber}>
            {notifications.length}
          </Text>
        </View>

        <View>
          <Text style={styles.summaryLabel}>
            Belum dibaca
          </Text>
          <Text style={styles.summaryNumber}>
            {unreadCount}
          </Text>
        </View>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setFilter("all")}
            style={[
              styles.tab,
              filter === "all" && styles.activeTab,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                filter === "all" && styles.activeTabText,
              ]}
            >
              Semua
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilter("unread")}
            style={[
              styles.tab,
              filter === "unread" && styles.activeTab,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                filter === "unread" && styles.activeTabText,
              ]}
            >
              Belum dibaca
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => void markAllAsRead()}
          disabled={unreadCount === 0 || markingAll}
        >
          <Text
            style={[
              styles.markAll,
              unreadCount === 0 && styles.disabledText,
            ]}
          >
            {markingAll ? "Memproses..." : "Baca semua"}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[C.maroon]}
          />
        }
      >
        {visibleNotifications.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🔔</Text>

            <Text style={styles.emptyTitle}>
              Belum ada notifikasi
            </Text>

            <Text style={styles.muted}>
              {filter === "unread"
                ? "Semua notifikasi sudah dibaca."
                : "Notifikasi baru akan muncul di halaman ini."}
            </Text>
          </View>
        ) : (
          visibleNotifications.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => void markAsRead(item.id)}
              style={({ pressed }) => [
                styles.card,
                !item.is_read && styles.unreadCard,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: item.is_read
                      ? C.border
                      : C.maroon,
                  },
                ]}
              />

              <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>
                    {item.title}
                  </Text>

                  <Text
                    style={[
                      styles.status,
                      item.is_read
                        ? styles.readStatus
                        : styles.unreadStatus,
                    ]}
                  >
                    {item.is_read ? "Dibaca" : "Baru"}
                  </Text>
                </View>

                <Text style={styles.message}>
                  {item.message}
                </Text>

                <Text style={styles.date}>
                  {formatDate(item.created_at)}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.cream,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.cream,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.maroon,
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 22,
    gap: 14,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  backText: {
    color: C.white,
    fontSize: 34,
    lineHeight: 38,
  },
  headerTitle: {
    flex: 1,
  },
  title: {
    color: C.white,
    fontSize: 22,
    fontWeight: "800",
  },
  subtitle: {
    color: "#EAD9DE",
    fontSize: 12,
    marginTop: 4,
  },
  summary: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: C.white,
    margin: 16,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
  },
  summaryLabel: {
    fontSize: 12,
    color: C.muted,
  },
  summaryNumber: {
    color: C.maroon,
    fontSize: 25,
    fontWeight: "800",
    marginTop: 5,
  },
  toolbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
  },
  tab: {
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 20,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  activeTab: {
    backgroundColor: C.maroon,
    borderColor: C.maroon,
  },
  tabText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  activeTabText: {
    color: C.white,
  },
  markAll: {
    color: C.maroon,
    fontSize: 12,
    fontWeight: "700",
  },
  disabledText: {
    color: C.muted,
  },
  list: {
    padding: 16,
    paddingTop: 4,
    paddingBottom: 35,
    gap: 12,
  },
  card: {
    flexDirection: "row",
    backgroundColor: C.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
    padding: 15,
    gap: 12,
  },
  unreadCard: {
    borderColor: "#D8B8C1",
    backgroundColor: "#FFFCFC",
  },
  pressed: {
    opacity: 0.75,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginTop: 6,
  },
  cardBody: {
    flex: 1,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    fontWeight: "800",
  },
  status: {
    fontSize: 10,
    fontWeight: "700",
  },
  readStatus: {
    color: C.muted,
  },
  unreadStatus: {
    color: C.maroon,
  },
  message: {
    color: C.text,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  date: {
    color: C.muted,
    fontSize: 10,
    marginTop: 10,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 60,
    paddingHorizontal: 25,
  },
  emptyIcon: {
    fontSize: 35,
    marginBottom: 12,
  },
  emptyTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 7,
  },
  muted: {
    color: C.muted,
    fontSize: 12,
    textAlign: "center",
  },
});
