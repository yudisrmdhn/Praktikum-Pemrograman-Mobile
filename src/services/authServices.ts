
import { supabase } from './supabase';

export async function signUp(
  email: string,
  password: string,
  nama: string,
  nim: string,
  prodi: string,
  callsign: string
) {
  if (
    !email.trim() ||
    !password ||
    !nama.trim() ||
    !nim.trim() ||
    !prodi.trim() ||
    !callsign.trim()
  ) {
    throw new Error('Semua kolom wajib diisi.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: {
        nama: nama.trim(),
        nim: nim.trim(),
        prodi: prodi.trim(),
        callsign: callsign.trim(),
        role: 'mahasiswa',
      },
    },
  });

  if (error) {
    throw new Error(`Registrasi gagal: ${error.message}`);
  }

  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: password.trim(),
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  

  if (error) {
    throw new Error(error.message);
  }
}
