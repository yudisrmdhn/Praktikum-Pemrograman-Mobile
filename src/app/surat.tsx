
import { useState } from "react";
import {
  Alert,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { supabase } from "../services/supabase";

function showMessage(
  title: string,
  message: string,
  onOk?: () => void
) {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
    onOk?.();
    return;
  }

  Alert.alert(title, message, [
    { text: "OK", onPress: onOk },
  ]);
}

type JenisSurat = "Izin" | "Sakit";

const mataKuliah = [
  "Pemrograman Mobile C",
  "Prak Pemrograman Mobile",
  "Metopen E",
  "Pemrograman Web D",
  "Pengantar Game B",
];

export default function Surat() {
  const router = useRouter();

  const [jenisSurat, setJenisSurat] =
    useState<JenisSurat>("Izin");
  const [selectedCourse, setSelectedCourse] = useState("");
  const [tanggal, setTanggal] = useState(
    new Date().toLocaleDateString("en-CA")
  );
  const [alasan, setAlasan] = useState("");
  const [file, setFile] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [loading, setLoading] = useState(false);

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
        showMessage(
          "Ukuran File Terlalu Besar",
          "Ukuran maksimal dokumen adalah 5 MB."
        );
        return;
      }

      setFile(selectedFile);
    } catch (error) {
      console.error(error);
      showMessage("Error", "Gagal memilih dokumen.");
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
    if (
      !selectedCourse ||
      !tanggal ||
      !alasan.trim() ||
      !file
    ) {
      showMessage(
        "Data Belum Lengkap",
        "Lengkapi mata kuliah, tanggal, alasan, dan dokumen."
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      showMessage(
        "Tanggal Tidak Valid",
        "Gunakan format YYYY-MM-DD."
      );
      return;
    }

    try {
      setLoading(true);

      // 1. Periksa pengguna login
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("Silakan login terlebih dahulu.");
      }

      // 2. Ambil NIM dari profiles
      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("nim")
          .eq("id", user.id)
          .single();

      if (profileError || !profile?.nim) {
        throw new Error("NIM pengguna tidak ditemukan.");
      }

      // 3. Siapkan file
      const response = await fetch(file.uri);
      const fileBody = await response.blob();

      const extension =
        file.name.split(".").pop()?.toLowerCase() || "file";

      const filePath =
        `${user.id}/${Date.now()}.${extension}`;

      // 4. Upload ke Storage
      const { error: uploadError } = await supabase.storage
        .from("surat")
        .upload(filePath, fileBody, {
          contentType:
            file.mimeType || "application/octet-stream",
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      // 5. Simpan data ke tabel leave_requests
      const { error: insertError } = await supabase
        .from("leave_requests")
        .insert({
          user_id: user.id,
          nim: profile.nim,
          mata_kuliah: selectedCourse,
          tanggal: tanggal,
          jenis_izin: jenisSurat,
          alasan: alasan.trim(),
          file_path: filePath,
        });

      // 6. Jika database gagal, hapus file yang sudah diupload
      if (insertError) {
        await supabase.storage
          .from("surat")
          .remove([filePath]);

        throw insertError;
      }

      showMessage(
        "Berhasil",
        "Pengajuan berhasil dikirim dan tersimpan di Supabase.",
        () => router.back()
      );

    } catch (error: any) {
      console.error("Gagal mengirim pengajuan:", error);

      showMessage(
        "Pengajuan Gagal",
        error?.message ||
          "Terjadi kesalahan saat mengirim pengajuan."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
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
        <Text style={styles.sectionTitle}>
          Jenis Pengajuan
        </Text>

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

        <View style={styles.courseContainer}>
          {mataKuliah.map((course) => (
            <Pressable
              key={course}
              style={[
                styles.courseButton,
                selectedCourse === course &&
                  styles.courseActive,
              ]}
              onPress={() => setSelectedCourse(course)}
            >
              <Text
                style={[
                  styles.courseText,
                  selectedCourse === course &&
                    styles.courseActiveText,
                ]}
              >
                {course}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>
          Tanggal Pengajuan
        </Text>

        <TextInput
          style={styles.input}
          value={tanggal}
          onChangeText={setTanggal}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#A99A9A"
        />

        <Text style={styles.sectionTitle}>
          Alasan Pengajuan
        </Text>

        <TextInput
          style={[styles.input, styles.reasonInput]}
          value={alasan}
          onChangeText={setAlasan}
          placeholder="Tuliskan alasan izin atau sakit..."
          placeholderTextColor="#A99A9A"
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.sectionTitle}>
          Upload Dokumen
        </Text>

        <Text style={styles.description}>
          Pilih surat izin atau surat sakit dalam format PDF,
          JPG, atau PNG. Ukuran maksimal 5 MB.
        </Text>

        <Pressable
          style={styles.uploadBox}
          onPress={handlePickDocument}
          disabled={loading}
        >
          <Text style={styles.uploadIcon}>＋</Text>
          <Text style={styles.uploadTitle}>
            Pilih Dokumen
          </Text>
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
                <Text
                  style={styles.fileName}
                  numberOfLines={2}
                >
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
  courseContainer: {
    gap: 9,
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
});
