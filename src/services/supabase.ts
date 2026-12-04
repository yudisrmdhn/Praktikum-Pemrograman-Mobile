
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: false,
      detectSessionInUrl: false,
    },
  }
);

// Fungsi untuk menguji koneksi Supabase
export const testSupabaseConnection = async (): Promise<boolean> => {
  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error(
        'Supabase URL atau API Key belum dikonfigurasi.'
      );
    }

    const response = await fetch(
      `${supabaseUrl}/auth/v1/health`,
      {
        method: 'GET',
        headers: {
          apikey: supabaseAnonKey,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status}`);
    }

    console.log('Koneksi ke Supabase berhasil!');
    return true;
  } catch (error) {
    console.error('Koneksi Supabase gagal:', error);
    return false;
  }
};
