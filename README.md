<div align="center">

# 📱 AttendUMM — Smart Attendance System

**Sistem Presensi Digital Berbasis Mobile untuk Mahasiswa Teknik Informatika Universitas Muhammadiyah Malang**

[![Expo](https://img.shields.io/badge/Expo-React_Native-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Cloud_Database-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Android](https://img.shields.io/badge/Platform-Android_APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://expo.dev/eas)
[![Status](https://img.shields.io/badge/Status-UAP_Ready-800020?style=for-the-badge)](#)

*Dibangun untuk memenuhi Ujian Akhir Praktikum (UAP) Pemrograman Mobile — Modul 1 hingga Modul 6*

</div>

---

## 📑 Daftar Isi

1. [Tentang Proyek](#-tentang-proyek)
2. [Latar Belakang & Solusi](#-latar-belakang--solusi)
3. [Fitur Utama](#-fitur-utama)
   - [Role Mahasiswa (Student Portal)](#-role-mahasiswa-student-portal)
   - [Role Admin (Admin Portal)](#-role-admin-admin-portal)
4. [Arsitektur & Alur Kerja Sistem](#-arsitektur--alur-kerja-sistem)
5. [Pemenuhan Modul UAP (Modul 1–6)](#-pemenuhan-modul-uap-modul-16)
6. [Tech Stack](#-tech-stack)
7. [Struktur Folder Proyek](#-struktur-folder-proyek)
8. [Panduan Instalasi & Menjalankan Lokal](#-panduan-instalasi--menjalankan-lokal)
9. [Konfigurasi Environment Variables](#-konfigurasi-environment-variables)
10. [Build Android APK (EAS Build)](#-build-android-apk-eas-build)
11. [Troubleshooting Umum](#-troubleshooting-umum)
12. [Rencana Pengembangan (Roadmap)](#-rencana-pengembangan-roadmap)
13. [Anggota Kelompok](#-anggota-kelompok)
14. [Lisensi](#-lisensi)

---

## 📖 Tentang Proyek

**AttendUMM** adalah aplikasi presensi digital berbasis *mobile* yang dirancang khusus untuk mahasiswa **Program Studi Teknik Informatika, Fakultas Teknik, Universitas Muhammadiyah Malang (UMM)**.

Dengan mengusung antarmuka modern bernuansa marun-krem yang konsisten dengan identitas visual kampus, AttendUMM menyatukan proses pencatatan kehadiran, validasi lokasi GPS, pemantauan riwayat presensi per mata kuliah, pengajuan surat izin/sakit beserta lampiran dokumen, hingga notifikasi persetujuan admin dalam satu aplikasi terintegrasi berbasis *cloud*.

---

## 💡 Latar Belakang & Solusi

### Permasalahan
Dalam kegiatan perkuliahan sehari-hari, beberapa metode presensi yang masih digunakan memiliki sejumlah keterbatasan:
- **Efisiensi Waktu**: Proses pemanggilan nama atau pengisian form secara manual memakan waktu efektif perkuliahan.
- **Validasi Lokasi**: Kurangnya verifikasi lokasi secara *real-time* membuka celah terjadinya titip absen.
- **Akses Informasi Terpisah**: Mahasiswa sering kesulitan memantau rekapitulasi kehadiran (*Hadir, Izin, Alpha*) secara langsung karena data tersebar.
- **Pengajuan Izin Tidak Terpusat**: Pengiriman surat izin atau surat keterangan sakit masih terpisah dari sistem pencatatan presensi utama.

### Solusi yang Dihadirkan AttendUMM
- **Validasi GPS Real-Time**: Memastikan mahasiswa benar-benar berada di area kampus saat melakukan presensi.
- **Integrasi Cloud Supabase**: Seluruh data presensi, akun, dan pengajuan izin langsung tersinkronisasi ke *cloud database* secara otomatis dan aman.
- **Role-Based Access Control (RBAC)**: Pemisahan jelas antara portal Mahasiswa dan portal Admin untuk menjaga keamanan dan kerapian pengelolaan data.
- **Notifikasi Terintegrasi**: Memberikan informasi instan ketika pengajuan izin mahasiswa telah disetujui atau ditolak oleh admin.

---

## ✨ Fitur Utama

### 🎓 Role Mahasiswa (Student Portal)
- **Splash Screen & Autentikasi Aman**
  - Splash screen dengan identitas visual AttendUMM.
  - Login menggunakan email dan kata sandi dengan fitur tampilkan/sembunyikan password.
  - Penyimpanan sesi login secara persisten dan terenkripsi menggunakan `Expo SecureStore`.
- **Dashboard Portal Mahasiswa**
  - Kartu identitas mahasiswa (Nama Lengkap, NIM, Program Studi).
  - Ringkasan statistik kehadiran secara *real-time* (**Hadir**, **Izin**, **Alpha**).
  - Akses cepat ke riwayat presensi, pengajuan surat izin/sakit, notifikasi, dan profil.
- **Riwayat Presensi Real-Time**
  - Menampilkan total catatan presensi yang tersimpan di Supabase.
  - Pengelompokan riwayat per mata kuliah (*Pemrograman Mobile*, *Praktikum Pemrograman Mobile*, *Pemrograman Web*, *Praktikum Pemrograman Web*, *Piranti Cerdas*, *Pemrograman Fungsional*, dll.).
  - Filter status kehadiran: **Semua**, **Hadir**, **Izin**, dan **Alpha**.
  - Tombol *Refresh Riwayat* untuk sinkronisasi ulang data terbaru dari server.
- **Pengajuan Surat Izin / Sakit**
  - Pilihan jenis pengajuan: **Surat Izin** atau **Surat Sakit**.
  - Pemilihan hari dan mata kuliah sesuai jadwal perkuliahan.
  - Input tanggal pengajuan dan alasan ketidakhadiran.
  - Unggah bukti/surat keterangan dalam format **PDF, JPG, atau PNG** langsung dari perangkat menggunakan `Expo Document Picker`.
  - Pemantauan status pengajuan (*Menunggu*, *Disetujui*, atau *Ditolak*).
- **Notifikasi & Pengingat Pintar**
  - Menampilkan total notifikasi dan jumlah notifikasi belum dibaca.
  - Filter notifikasi: **Semua** dan **Belum dibaca**.
  - Fitur **Baca semua** untuk menandai seluruh pemberitahuan sekali klik.
  - Pemberitahuan otomatis saat admin menyetujui/menolak pengajuan izin.
- **Profil Mahasiswa**
  - Menampilkan informasi detail akun (NIM, Program Studi, Email, Universitas).
  - Ringkasan informasi *Tentang AttendUMM*.

### 🛡️ Role Admin (Admin Portal)
- **Rekap Presensi Keseluruhan**
  - Ringkasan total data presensi kelas (**Hadir**, **Izin**, **Alpha**, dan **Total Catatan Presensi**).
  - Visualisasi **Persentase Kehadiran** menggunakan *progress bar* *real-time*.
- **Moderasi & Validasi Pengajuan Izin**
  - Daftar permohonan surat izin/sakit mahasiswa yang berstatus **Menunggu**.
  - Informasi lengkap meliputi NIM, mata kuliah, tanggal, jenis izin, dan alasan.
  - Tombol aksi cepat **Setujui** atau **Tolak** yang langsung memperbarui database Supabase dan mengirim notifikasi ke mahasiswa.

---

## 🏗️ Arsitektur & Alur Kerja Sistem

```text
┌──────────────────────────────────────────────────────────────┐
│                     PENGGUNA (MOBILE APP)                    │
│                 React Native + Expo + TypeScript             │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────┐
│                 1. AUTENTIKASI & ROLE CHECK                  │
│     Supabase Auth  ◄──────────────────►  Expo SecureStore    │
│           (Pemisahan Role: Mahasiswa  vs  Admin)             │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────┐
│                2. AKSES PERANGKAT (MODUL 5)                  │
│    Location GPS (Validasi Area)  &  Document Picker (PDF)    │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────┐
│            3. SINKRONISASI CLOUD (MODUL 3 & 4)               │
│        Supabase PostgreSQL Database & File Storage           │
│     (Tabel: users, presensi, pengajuan_izin, notifikasi)     │
└──────────────────────────────┬───────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────┐
│             4. NOTIFIKASI REAL-TIME (MODUL 6)                │
│        Expo Notifications & In-App Notification Center       │
└──────────────────────────────────────────────────────────────┘
