
import { supabase } from "./supabase";

// Mengambil data presensi
// RLS Supabase akan membatasi data sesuai role pengguna.
export async function getAttendance() {
  const { data, error } = await supabase
    .from("attendance")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return data;
}

// Menambahkan data presensi
export async function addAttendance(
  nim: string,
  mataKuliah: string,
  status: "Hadir" | "Izin" | "Alpha"
) {
  const { data: userData, error: userError } =
    await supabase.auth.getUser();

  if (userError || !userData.user) {
    throw new Error("Pengguna belum login.");
  }

  const { data, error } = await supabase
    .from("attendance")
    .insert({
      user_id: userData.user.id,
      nim,
      mata_kuliah: mataKuliah,
      status,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}
