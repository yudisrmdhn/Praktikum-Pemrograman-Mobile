import {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../services/supabase";

export interface Profile {
  id: string;
  nama: string;
  nim: string | null;
  prodi: string | null;
  callsign: string | null;
  role: "admin" | "mahasiswa";
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: "admin" | "mahasiswa" | null;
  loading: boolean;
  signingOut: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  const mountedRef = useRef(true);
  const signingOutRef = useRef(false);
  const requestIdRef = useRef(0);

  const clearAuthState = useCallback(() => {
    if (!mountedRef.current) return;

    requestIdRef.current++;

    setSession(null);
    setUser(null);
    setProfile(null);
    setLoading(false);
  }, []);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, nama, nim, prodi, callsign, role")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("[AUTH] Gagal mengambil profil:", error.message);
      if (mountedRef.current) setProfile(null);
      return;
    }

    if (!data) {
      console.error("[AUTH] Profil tidak ditemukan:", userId);
      if (mountedRef.current) setProfile(null);
      return;
    }

    if (mountedRef.current) {
      setProfile(data as Profile);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getUser();

      if (error || !data.user) {
        if (mountedRef.current) setProfile(null);
        return;
      }

      await loadProfile(data.user.id);
    } catch (error) {
      console.error("[AUTH] Refresh profil gagal:", error);
      if (mountedRef.current) setProfile(null);
    }
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    if (signingOutRef.current) {
      console.log("[LOGOUT] Proses logout sedang berjalan.");
      return;
    }

    signingOutRef.current = true;
    setSigningOut(true);

    try {
      console.log("[LOGOUT] 1. Memulai logout");

      console.log("[LOGOUT] 2. Memanggil Supabase signOut");

      const { error } = await supabase.auth.signOut({
        scope: "local",
      });

      console.log("[LOGOUT] 3. Supabase signOut selesai");

      if (error) {
        console.error("[LOGOUT] Supabase error:", error.message);
        throw error;
      }

      clearAuthState();

      console.log("[LOGOUT] 4. State autentikasi dibersihkan");
      console.log("[LOGOUT] 5. Logout berhasil");
    } catch (error) {
      console.error("[LOGOUT] Logout gagal:", error);
      throw error;
    } finally {
      signingOutRef.current = false;

      if (mountedRef.current) {
        setSigningOut(false);
      }
    }
  }, [clearAuthState]);

  useEffect(() => {
    mountedRef.current = true;

    let authEventReceived = false;

    const handleSession = (newSession: Session | null) => {
      if (!mountedRef.current) return;

      const currentRequest = ++requestIdRef.current;
      const newUser = newSession?.user ?? null;

      setSession(newSession);
      setUser(newUser);
      setProfile(null);

      if (!newUser) {
        setLoading(false);
        return;
      }

      setLoading(true);

      Promise.resolve().then(async () => {
        if (!mountedRef.current || currentRequest !== requestIdRef.current) {
          return;
        }

        try {
          const { data, error } = await supabase
            .from("profiles")
            .select("id, nama, nim, prodi, callsign, role")
            .eq("id", newUser.id)
            .maybeSingle();

          if (!mountedRef.current || currentRequest !== requestIdRef.current) {
            return;
          }

          if (error) {
            console.error("[AUTH] Gagal mengambil profil:", error.message);
            setProfile(null);
          } else if (!data) {
            console.error(
              "[AUTH] Profil pengguna tidak ditemukan:",
              newUser.id,
            );
            setProfile(null);
          } else {
            setProfile(data as Profile);
          }
        } catch (error) {
          if (mountedRef.current && currentRequest === requestIdRef.current) {
            console.error("[AUTH] Kesalahan mengambil profil:", error);
            setProfile(null);
          }
        } finally {
          if (mountedRef.current && currentRequest === requestIdRef.current) {
            setLoading(false);
          }
        }
      });
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      authEventReceived = true;
      handleSession(newSession);
    });

    const getInitialSession = async () => {
      try {
        console.log("[AUTH] Mengambil session awal");

        const { data, error } = await supabase.auth.getSession();

        if (!mountedRef.current || authEventReceived) return;

        if (error) {
          console.error("[AUTH] Gagal mengambil session:", error.message);
          setLoading(false);
          return;
        }

        handleSession(data.session);
      } catch (error) {
        if (mountedRef.current) {
          console.error("[AUTH] Kesalahan session awal:", error);
          setLoading(false);
        }
      }
    };

    void getInitialSession();

    return () => {
      mountedRef.current = false;
      requestIdRef.current++;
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
        signingOut,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
