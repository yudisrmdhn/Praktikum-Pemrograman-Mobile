
import React, {
  createContext,
  useCallback,
  useEffect,
  useState,
  ReactNode,
} from 'react';

import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

export interface Profile {
  id: string;
  nama: string;
  nim: string | null;
  prodi: string | null;
  callsign: string | null;
  role: 'admin' | 'mahasiswa';
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: 'admin' | 'mahasiswa' | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, nama, nim, prodi, callsign, role')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Gagal mengambil profil:', error.message);
      setProfile(null);
      return;
    }

    if (!data) {
      console.error('Profil pengguna tidak ditemukan:', userId);
      setProfile(null);
      return;
    }

    setProfile(data as Profile);
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      setProfile(null);
      return;
    }

    await loadProfile(data.user.id);
  }, [loadProfile]);

  useEffect(() => {
    let mounted = true;
    let requestId = 0;

    const handleSession = (newSession: Session | null) => {
      if (!mounted) return;

      const currentRequest = ++requestId;
      const newUser = newSession?.user ?? null;

      setSession(newSession);
      setUser(newUser);
      setProfile(null);

      if (!newUser) {
        setLoading(false);
        return;
      }

      setLoading(true);

      // Jalankan setelah callback autentikasi selesai.
      Promise.resolve().then(async () => {
        if (!mounted || currentRequest !== requestId) return;

        try {
          const { data, error } = await supabase
            .from('profiles')
            .select('id, nama, nim, prodi, callsign, role')
            .eq('id', newUser.id)
            .maybeSingle();

          if (!mounted || currentRequest !== requestId) return;

          if (error) {
            console.error('Gagal mengambil profil:', error.message);
            setProfile(null);
          } else if (!data) {
            console.error(
              'Profil pengguna tidak ditemukan:',
              newUser.id
            );
            setProfile(null);
          } else {
            setProfile(data as Profile);
          }
        } catch (error) {
          if (mounted && currentRequest === requestId) {
            console.error('Terjadi kesalahan saat mengambil profil:', error);
            setProfile(null);
          }
        } finally {
          if (mounted && currentRequest === requestId) {
            setLoading(false);
          }
        }
      });
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      handleSession(newSession);
    });

    const getInitialSession = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        console.error('Gagal mengambil session:', error.message);
        setLoading(false);
        return;
      }

      handleSession(data.session);
    };

    void getInitialSession();

    return () => {
      mounted = false;
      requestId++;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        role: profile?.role ?? null,
        loading,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
