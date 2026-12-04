
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { supabase } from "../services/supabase";

type JenisSurat = "Izin" | "Sakit";

// Daftar mata kuliah mengikuti nama dan pengelompokan hari pada dashboard.
const jadwalMataKuliah: Record<string, string[]> = {
  Senin: [
    "Praktikum Pemrograman Web",
    "Piranti Cerdas",
    "Pemrograman Fungsional",
    "Praktikum Pemrograman Fungsional",
  ],
  Selasa: [
    "Pemrograman Mobile",
    "Praktikum Pemrograman Mobile",
    "Metode Penelitian",
  ],
  Rabu: [
    "Pemrograman Web",
    "Pengantar Game",
  ],
  Kamis: [
    "Etika dan Profesi",
  ],
  Jumat: [],
  Sabtu: [],
};

const hariKuliah = Object.keys(jadwalMataKuliah);

export default function Surat() {
  const router = useRouter();

  const [jenisSurat, setJenisSurat] = useState<JenisSurat>("Izin");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedDay, setSelectedDay] = useState("Senin");
  const [tanggal, setTanggal] = useState(
    new Date().toLocaleDateString("en-CA")
  );
  const [alasan, setAlasan] = useState("");
  const [file, setFile] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({
    visible: false,
    title: "",
    message: "",
    success: false,
  });

  function showFeedback(
    title: string,
    message: string,
    success = false
  ) {
    setFeedback({ visible: true, title, message, success });
  }

  function closeFeedback() {
    const shouldGoBack = feedback.success;
    setFeedback((current) => ({ ...current, visible: false }));

    if (shouldGoBack) {
      router.back();
    }
  }

  async function handlePickDocument() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "image/jpeg",
          "image/png",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;

      const selectedFile = result.assets[0];

      if (
        selectedFile.size &&
        selectedFile.size > 5 * 1024 * 1024
      ) {
        showFeedback(
          "Ukuran File Terlalu Besar",
          "Ukuran maksimal dokumen yang dapat diunggah adalah 5 MB."
        );
        return;
      }

      setFile(selectedFile);
    } catch (error) {
      showFeedback("Gagal Memilih Dokumen", "Dokumen tidak berhasil dipilih. Silakan coba lagi.");
      console.log(error);
    }
  }

  function formatFileSize(size?: number) {
    if (!size) return "Ukuran tidak diketahui";
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(2)} KB`;
    }
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function handleSubmit() {
    if (!selectedCourse || !tanggal || !alasan.trim() || !file) {
      showFeedback(
        "Data Belum Lengkap",
        "Lengkapi mata kuliah, tanggal, alasan, dan dokumen sebelum mengirim pengajuan."
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      showFeedback("Tanggal Tidak Valid", "Gunakan format tanggal YYYY-MM-DD.");
      return;
    }

    try {
      setLoading(true);

      // 1. Periksa pengguna yang sedang login
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Silakan login terlebih dahulu.");
      }

      // 2. Ambil NIM dari tabel profiles
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("nim")
        .eq("id", user.id)
        .single();

      if (profileError || !profile?.nim) {
        throw new Error("NIM pengguna tidak ditemukan.");
      }

      // 3. Siapkan file untuk diunggah
      const response = await fetch(file.uri);
      const fileBody = await response.blob();

      const extension = file.name.split(".").pop() || "file";
      const filePath = `${user.id}/${Date.now()}.${extension}`;

      // 4. Upload file ke Storage bucket surat
      const { error: uploadError } = await supabase.storage
        .from("surat")
        .upload(filePath, fileBody, {
          contentType: file.mimeType || "application/octet-stream",
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      // 5. Simpan data pengajuan ke tabel leave_requests
      const { error: insertError } = await supabase
        .from("leave_requests")
        .insert({
          user_id: user.id,
          nim: profile.nim,
          mata_kuliah: selectedCourse,
          tanggal,
          jenis_izin: jenisSurat,
          alasan: alasan.trim(),
          file_path: filePath,
          status: "Menunggu",
        });

      // 6. Hapus file jika penyimpanan database gagal
      if (insertError) {
        await supabase.storage.from("surat").remove([filePath]);
        throw insertError;
      }

      showFeedback(
        "Pengajuan Berhasil Dikirim",
        "Dokumen dan data pengajuan sudah tersimpan. Pengajuan kamu sekarang berstatus Menunggu Persetujuan Admin.",
        true
      );
    } catch (error: any) {
      console.error("Gagal mengirim pengajuan:", error);

      showFeedback(
        "Pengajuan Gagal",
        error?.message || "Terjadi kesalahan saat mengirim pengajuan. Silakan coba lagi."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>‹ Kembali</Text>
        </Pressable>

        <Text style={styles.title}>Pengajuan Surat</Text>
        <Text style={styles.subtitle}>
          Ajukan surat izin atau sakit untuk keperluan presensi.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Jenis Pengajuan</Text>

        <View style={styles.row}>
          {(["Izin", "Sakit"] as JenisSurat[]).map((item) => (
            <Pressable
              key={item}
              style={[
                styles.typeButton,
                jenisSurat === item && styles.activeButton,
              ]}
              onPress={() => setJenisSurat(item)}
            >
              <Text
                style={[
                  styles.typeText,
                  jenisSurat === item && styles.activeText,
                ]}
              >
                Surat {item}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Mata Kuliah</Text>

        <Text style={styles.helperText}>
          Pilih hari terlebih dahulu, lalu pilih mata kuliah sesuai jadwal.
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayContainer}
        >
          {hariKuliah.map((day) => (
            <Pressable
              key={day}
              style={[
                styles.dayButton,
                selectedDay === day && styles.dayButtonActive,
              ]}
              onPress={() => setSelectedDay(day)}
            >
              <Text
                style={[
                  styles.dayText,
                  selectedDay === day && styles.dayTextActive,
                ]}
              >
                {day}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {jadwalMataKuliah[selectedDay].length > 0 ? (
          <View style={styles.courseContainer}>
            {jadwalMataKuliah[selectedDay].map((course) => (
              <Pressable
                key={course}
                style={[
                  styles.courseButton,
                  selectedCourse === course && styles.courseActive,
                ]}
                onPress={() => setSelectedCourse(course)}
              >
                <View style={styles.courseChoiceContent}>
                  <View style={styles.courseChoiceText}>
                    <Text
                      style={[
                        styles.courseText,
                        selectedCourse === course && styles.courseActiveText,
                      ]}
                    >
                      {course}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      selectedCourse === course && styles.radioOuterActive,
                    ]}
                  >
                    {selectedCourse === course && <View style={styles.radioInner} />}
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={styles.emptyDay}>
            <Text style={styles.emptyDayTitle}>
              {selectedDay === "Jumat"
                ? "Jadwal Jumat belum dimasukkan"
                : "Tidak ada jadwal kuliah"}
            </Text>
            <Text style={styles.emptyDayText}>
              {selectedDay === "Jumat"
                ? "Hari Jumat memiliki penanda jadwal pada dashboard, tetapi nama mata kuliahnya belum terlihat pada gambar yang dikirim."
                : "Tidak ada mata kuliah yang terdaftar pada hari Sabtu."}
            </Text>
          </View>
        )}

        {selectedCourse !== "" && (
          <View style={styles.selectedCourseBox}>
            <Text style={styles.selectedCourseLabel}>MATA KULIAH DIPILIH</Text>
            <Text style={styles.selectedCourseName}>{selectedCourse}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Tanggal Pengajuan</Text>
        <TextInput
          style={styles.input}
          value={tanggal}
          onChangeText={setTanggal}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#A99A9A"
        />

        <Text style={styles.sectionTitle}>Alasan Pengajuan</Text>
        <TextInput
          style={[styles.input, styles.reasonInput]}
          value={alasan}
          onChangeText={setAlasan}
          placeholder="Tuliskan alasan izin atau sakit..."
          placeholderTextColor="#A99A9A"
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.sectionTitle}>Upload Dokumen</Text>

        <Text style={styles.description}>
          Pilih surat izin atau surat sakit dalam format PDF, JPG,
          atau PNG. Ukuran maksimal 5 MB.
        </Text>

        <Pressable
          style={styles.uploadBox}
          onPress={handlePickDocument}
          disabled={loading}
        >
          <Text style={styles.uploadIcon}>＋</Text>
          <Text style={styles.uploadTitle}>Pilih Dokumen</Text>
          <Text style={styles.uploadSubtitle}>
            Tekan untuk memilih file dari perangkat
          </Text>
        </Pressable>

        {file && (
          <View style={styles.fileCard}>
            <View style={styles.fileInfo}>
              <View style={styles.fileIconBox}>
                <Text style={styles.fileIcon}>FILE</Text>
              </View>

              <View style={styles.fileDetails}>
                <Text style={styles.fileName} numberOfLines={2}>
                  {file.name}
                </Text>
                <Text style={styles.fileSize}>
                  {formatFileSize(file.size)}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => setFile(null)}
              disabled={loading}
            >
              <Text style={styles.removeButton}>Hapus</Text>
            </Pressable>
          </View>
        )}

        <Pressable
          style={[
            styles.submitButton,
            loading && styles.disabledButton,
          ]}
          onPress={handleSubmit}
          disabled={loading}
        >
          <Text style={styles.submitText}>
            {loading ? "MENGIRIM..." : "KIRIM PENGAJUAN"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>

    <Modal
      visible={feedback.visible}
      transparent
      animationType="fade"
      onRequestClose={closeFeedback}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.feedbackCard}>
          <View
            style={[
              styles.feedbackIconCircle,
              feedback.success
                ? styles.feedbackIconSuccess
                : styles.feedbackIconWarning,
            ]}
          >
            <Text style={styles.feedbackIcon}>
              {feedback.success ? "✓" : "!"}
            </Text>
          </View>

          <Text style={styles.feedbackEyebrow}>
            ATTENDUMM · PENGAJUAN SURAT
          </Text>

          <Text style={styles.feedbackTitle}>{feedback.title}</Text>
          <Text style={styles.feedbackMessage}>{feedback.message}</Text>

          <Pressable
            style={styles.feedbackButton}
            onPress={closeFeedback}
          >
            <Text style={styles.feedbackButtonText}>
              {feedback.success ? "KEMBALI KE DASHBOARD" : "MENGERTI"}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F0E7",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
    marginTop: 10,
  },
  backButton: {
    marginBottom: 20,
  },
  backText: {
    color: "#641D35",
    fontSize: 15,
    fontWeight: "bold",
  },
  title: {
    fontSize: 27,
    fontWeight: "bold",
    color: "#641D35",
  },
  subtitle: {
    color: "#887C77",
    fontSize: 14,
    marginTop: 7,
    lineHeight: 21,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#EADBD4",
  },
  sectionTitle: {
    color: "#421626",
    fontWeight: "bold",
    fontSize: 16,
    marginTop: 18,
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  typeButton: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#EADBD4",
    alignItems: "center",
  },
  activeButton: {
    backgroundColor: "#641D35",
    borderColor: "#641D35",
  },
  typeText: {
    color: "#514348",
    fontWeight: "600",
  },
  activeText: {
    color: "#FFFFFF",
  },
  helperText: {
    color: "#887C77",
    fontSize: 12,
    lineHeight: 18,
    marginTop: -4,
    marginBottom: 12,
  },
  dayContainer: {
    gap: 8,
    paddingBottom: 4,
  },
  dayButton: {
    minWidth: 76,
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#EADBD4",
    backgroundColor: "#FFFCF9",
    alignItems: "center",
  },
  dayButtonActive: {
    backgroundColor: "#641D35",
    borderColor: "#641D35",
  },
  dayText: {
    color: "#514348",
    fontSize: 13,
    fontWeight: "700",
  },
  dayTextActive: {
    color: "#FFFFFF",
  },
  courseContainer: {
    gap: 9,
    marginTop: 12,
  },
  courseChoiceContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  courseChoiceText: {
    flex: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#C9B8B3",
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterActive: {
    borderColor: "#641D35",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#641D35",
  },
  emptyDay: {
    marginTop: 12,
    padding: 18,
    borderRadius: 10,
    backgroundColor: "#F8F1EC",
    borderWidth: 1,
    borderColor: "#EADBD4",
    alignItems: "center",
  },
  emptyDayTitle: {
    color: "#421626",
    fontWeight: "bold",
    fontSize: 14,
  },
  emptyDayText: {
    color: "#887C77",
    fontSize: 12,
    marginTop: 5,
    textAlign: "center",
  },
  selectedCourseBox: {
    marginTop: 12,
    padding: 13,
    borderRadius: 10,
    backgroundColor: "#F5E8EC",
    borderWidth: 1,
    borderColor: "#E5CDD5",
  },
  selectedCourseLabel: {
    color: "#9A6575",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  selectedCourseName: {
    color: "#641D35",
    fontSize: 14,
    fontWeight: "bold",
  },
  courseButton: {
    padding: 14,
    borderWidth: 1,
    borderColor: "#EADBD4",
    borderRadius: 10,
    backgroundColor: "#FFFCF9",
  },
  courseActive: {
    backgroundColor: "#F5E8EC",
    borderColor: "#641D35",
  },
  courseText: {
    color: "#514348",
    fontSize: 14,
  },
  courseActiveText: {
    color: "#641D35",
    fontWeight: "bold",
  },
  input: {
    borderWidth: 1,
    borderColor: "#EADBD4",
    borderRadius: 10,
    padding: 14,
    color: "#421626",
    backgroundColor: "#FFFCF9",
    fontSize: 14,
  },
  reasonInput: {
    minHeight: 100,
  },
  description: {
    fontSize: 13,
    color: "#887C77",
    lineHeight: 20,
    marginBottom: 12,
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#9A6575",
    backgroundColor: "#FFFCF9",
    borderRadius: 12,
    padding: 25,
    alignItems: "center",
  },
  uploadIcon: {
    fontSize: 32,
    color: "#641D35",
    marginBottom: 8,
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#641D35",
  },
  uploadSubtitle: {
    fontSize: 12,
    color: "#887C77",
    marginTop: 6,
    textAlign: "center",
  },
  fileCard: {
    marginTop: 15,
    padding: 13,
    backgroundColor: "#F5E8EC",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  fileInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fileIconBox: {
    backgroundColor: "#EAD5DC",
    padding: 10,
    borderRadius: 8,
  },
  fileIcon: {
    color: "#641D35",
    fontWeight: "bold",
  },
  fileDetails: {
    flex: 1,
  },
  fileName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#421626",
  },
  fileSize: {
    fontSize: 11,
    color: "#887C77",
    marginTop: 4,
  },
  removeButton: {
    color: "#B74747",
    fontWeight: "bold",
    padding: 8,
  },
  submitButton: {
    backgroundColor: "#641D35",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 24,
  },
  disabledButton: {
    opacity: 0.55,
  },
  submitText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(35, 15, 23, 0.48)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  feedbackCard: {
    width: "100%",
    maxWidth: 430,
    backgroundColor: "#FFFCF9",
    borderRadius: 22,
    paddingHorizontal: 28,
    paddingTop: 34,
    paddingBottom: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EADBD4",
    shadowColor: "#2A101B",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  feedbackIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  feedbackIconSuccess: {
    backgroundColor: "#E5F2E9",
  },
  feedbackIconWarning: {
    backgroundColor: "#F5E8EC",
  },
  feedbackIcon: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "bold",
    color: "#641D35",
  },
  feedbackEyebrow: {
    color: "#9A6575",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 1.1,
    textAlign: "center",
    marginBottom: 9,
  },
  feedbackTitle: {
    color: "#421626",
    fontSize: 23,
    lineHeight: 31,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
  },
  feedbackMessage: {
    color: "#887C77",
    fontSize: 15,
    lineHeight: 24,
    textAlign: "center",
    marginBottom: 24,
  },
  feedbackButton: {
    width: "100%",
    backgroundColor: "#641D35",
    borderRadius: 12,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  feedbackButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
});
