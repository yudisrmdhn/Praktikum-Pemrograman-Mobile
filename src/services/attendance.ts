
import { supabase } from "./supabase";

// Mengambil presensi khusus mahasiswa yang sedang login.

export async function getAttendance() {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError || !userData.user) {
    throw new Error("Pengguna belum login.");
  }

  const userId = userData.user.id;

  // Periksa role pengguna yang sedang login.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (!profile) {
    throw new Error("Profil pengguna tidak ditemukan.");
  }

  // Ambil seluruh presensi jika admin.
  let query = supabase
    .from("attendance")
    .select("*")
    .order("created_at", { ascending: false });

  // Mahasiswa hanya mengambil presensinya sendiri.
  if (profile.role !== "admin") {
    query = query.eq("user_id", userId);
  }

  const { data, error } = await query;

  if (error) {
    throw error;
  }

  return data ?? [];
}

// Menambahkan presensi milik mahasiswa yang sedang login.
export async function addAttendance(
  nim: string,
  mataKuliah: string,
  status: "Hadir" | "Izin" | "Alpha",
  tanggal?: string
) {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError || !userData.user) {
    throw new Error("Pengguna belum login.");
  }

  const userId = userData.user.id;

  const localDate =
    tanggal ??
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

  // Cegah pencatatan ganda untuk mata kuliah dan tanggal yang sama.
  const { data: existing, error: checkError } = await supabase
    .from("attendance")
    .select("id")
    .eq("user_id", userId)
    .eq("mata_kuliah", mataKuliah)
    .eq("tanggal", localDate)
    .maybeSingle();

  if (checkError) {
    throw checkError;
  }

  if (existing) {
    return existing;
  }

  const { data, error } = await supabase
    .from("attendance")
    .insert({
      user_id: userId,
      nim,
      mata_kuliah: mataKuliah,
      status,
      tanggal: localDate,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}
