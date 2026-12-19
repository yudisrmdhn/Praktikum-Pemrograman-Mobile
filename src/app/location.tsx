
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
} from "react-native";
import * as Location from "expo-location";

export default function LocationScreen() {
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Lokasi belum diambil");

  const getLocation = async () => {
    try {
      setLoading(true);
      setStatus("Meminta izin lokasi...");

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        setStatus("Izin lokasi ditolak");
        Alert.alert(
          "Izin Ditolak",
          "Izinkan akses lokasi untuk menggunakan fitur ini."
        );
        return;
      }

      setStatus("Mengambil koordinat...");

      const currentLocation =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

      setLatitude(currentLocation.coords.latitude);
      setLongitude(currentLocation.coords.longitude);
      setAccuracy(currentLocation.coords.accuracy);
      setStatus("Lokasi berhasil diperoleh");
    } catch (error) {
      console.error(error);
      setStatus("Gagal mendapatkan lokasi");

      Alert.alert(
        "Gagal",
        "Periksa pengaturan lokasi perangkat dan coba kembali."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>GPS Location</Text>

      <Text style={styles.description}>
        Ambil koordinat lokasi perangkat untuk mendukung
        proses presensi mahasiswa AttendUMM.
      </Text>

      <Pressable
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={getLocation}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Ambil Lokasi</Text>
        )}
      </Pressable>

      <Text style={styles.status}>{status}</Text>

      {latitude !== null && longitude !== null && (
        <View style={styles.result}>
          <Text style={styles.resultTitle}>
            Hasil Lokasi Perangkat
          </Text>

          <Text style={styles.label}>Latitude</Text>
          <Text style={styles.value}>{latitude}</Text>

          <Text style={styles.label}>Longitude</Text>
          <Text style={styles.value}>{longitude}</Text>

          <Text style={styles.label}>Accuracy</Text>
          <Text style={styles.value}>
            {accuracy !== null
              ? `${accuracy.toFixed(2)} meter`
              : "Tidak tersedia"}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F7F4",
    padding: 24,
    justifyContent: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#702D3C",
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    color: "#666666",
    lineHeight: 22,
    marginBottom: 24,
  },
  button: {
    backgroundColor: "#702D3C",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  status: {
    marginTop: 18,
    textAlign: "center",
    color: "#555555",
  },
  result: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 12,
    marginTop: 24,
    borderWidth: 1,
    borderColor: "#E5E1DC",
  },
  resultTitle: {
    fontSize: 17,
    fontWeight: "bold",
    marginBottom: 16,
    color: "#702D3C",
  },
  label: {
    fontSize: 13,
    color: "#777777",
    marginTop: 10,
  },
  value: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333333",
    marginTop: 4,
  },
});
