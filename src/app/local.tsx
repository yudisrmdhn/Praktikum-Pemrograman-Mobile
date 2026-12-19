
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
} from 'react-native';

import {
  requestNotificationPermission,
  sendLocalNotification,
  scheduleLocalNotification,
  scheduleDailyNotification,
  cancelLocalNotification,
  getScheduledNotifications,
} from '../services/notification';

export default function LocalNotificationScreen() {
  const [title, setTitle] = useState('Attend UMM');
  const [body, setBody] = useState('Ini adalah pengujian notifikasi lokal.');
  const [scheduledId, setScheduledId] = useState<string | null>(null);
  const [scheduledList, setScheduledList] = useState<any[]>([]);

  const showMessage = (message: string) => {
    if (Platform.OS === 'web') {
      window.alert(message);
    } else {
      Alert.alert('Attend UMM', message);
    }
  };

  const handlePermission = async () => {
    const granted = await requestNotificationPermission();

    showMessage(
      granted
        ? 'Izin notifikasi berhasil diberikan.'
        : 'Izin notifikasi belum diberikan.'
    );
  };

  const handleSendNotification = async () => {
    await sendLocalNotification(title, body);
    showMessage('Permintaan notifikasi langsung telah diproses.');
  };

  const handleScheduleNotification = async () => {
    const date = new Date(Date.now() + 60 * 1000);

    const id = await scheduleLocalNotification(
      title,
      'Notifikasi terjadwal: ' + body,
      date
    );

    if (id) {
      setScheduledId(id);
      showMessage('Notifikasi dijadwalkan satu menit dari sekarang.');
      loadScheduledNotifications();
    } else {
      showMessage('Notifikasi gagal dijadwalkan.');
    }
  };

  const handleDailyNotification = async () => {
    const id = await scheduleDailyNotification(
      title,
      'Pengingat harian: ' + body,
      7,
      0
    );

    if (id) {
      setScheduledId(id);
      showMessage('Pengingat harian berhasil dijadwalkan pukul 07.00.');
      loadScheduledNotifications();
    } else {
      showMessage('Pengingat harian gagal dijadwalkan.');
    }
  };

  const handleCancelNotification = async () => {
    if (!scheduledId) {
      showMessage('Belum ada notifikasi yang dipilih untuk dibatalkan.');
      return;
    }

    await cancelLocalNotification(scheduledId);
    setScheduledId(null);
    showMessage('Notifikasi terjadwal berhasil dibatalkan.');
    loadScheduledNotifications();
  };

  const loadScheduledNotifications = async () => {
    const notifications = await getScheduledNotifications();
    setScheduledList(notifications);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Local Notification</Text>
      <Text style={styles.description}>
        Pengujian notifikasi lokal dan terjadwal Attend UMM.
      </Text>

      <Text style={styles.label}>Judul Notifikasi</Text>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Masukkan judul"
      />

      <Text style={styles.label}>Isi Notifikasi</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={body}
        onChangeText={setBody}
        placeholder="Masukkan isi notifikasi"
        multiline
      />

      <TouchableOpacity
        style={styles.permissionButton}
        onPress={handlePermission}
      >
        <Text style={styles.buttonText}>Minta Izin Notifikasi</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={handleSendNotification}
      >
        <Text style={styles.buttonText}>Kirim Notifikasi Langsung</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={handleScheduleNotification}
      >
        <Text style={styles.buttonText}>
          Jadwalkan Notifikasi (1 Menit)
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={handleDailyNotification}
      >
        <Text style={styles.buttonText}>
          Jadwalkan Pengingat Harian (07.00)
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.cancelButton}
        onPress={handleCancelNotification}
      >
        <Text style={styles.buttonText}>
          Batalkan Notifikasi Terakhir
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.refreshButton}
        onPress={loadScheduledNotifications}
      >
        <Text style={styles.buttonText}>
          Periksa Notifikasi Terjadwal
        </Text>
      </TouchableOpacity>

      <View style={styles.listContainer}>
        <Text style={styles.listHeading}>
          Daftar Notifikasi Terjadwal: {scheduledList.length}
        </Text>

        {scheduledList.length === 0 ? (
          <Text style={styles.emptyText}>
            Belum ada notifikasi terjadwal.
          </Text>
        ) : (
          scheduledList.map((item) => (
            <View key={item.identifier} style={styles.listItem}>
              <Text style={styles.listTitle}>
                {item.content.title}
              </Text>
              <Text style={styles.listBody}>
                {item.content.body}
              </Text>
              <Text style={styles.listId}>
                ID: {item.identifier}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: '#F5F7FA',
  },
  heading: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    color: '#1E293B',
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  button: {
    backgroundColor: '#2563EB',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  permissionButton: {
    backgroundColor: '#475569',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  cancelButton: {
    backgroundColor: '#DC2626',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  refreshButton: {
    backgroundColor: '#059669',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  listContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 15,
    marginTop: 5,
  },
  listHeading: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 12,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 13,
  },
  listItem: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 12,
  },
  listTitle: {
    fontWeight: 'bold',
    color: '#1E293B',
  },
  listBody: {
    color: '#64748B',
    marginTop: 4,
  },
  listId: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 5,
  },
});
