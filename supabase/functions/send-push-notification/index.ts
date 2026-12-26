/// <reference lib="deno.ns" />

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

type RequestBody = {
  user_id?: string;
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
};

function isValidExpoToken(token: string) {
  return /^(ExpoPushToken|ExponentPushToken)\[[^\]]+\]$/.test(token);
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed." }, 405);
  }

  try {
    // 1. Validasi konfigurasi
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      throw new Error(
        "Konfigurasi SUPABASE_URL, SUPABASE_ANON_KEY, atau SUPABASE_SERVICE_ROLE_KEY belum tersedia.",
      );
    }

    // 2. Validasi sesi pengirim
    const authorization = req.headers.get("Authorization");

    if (!authorization) {
      return jsonResponse(
        { success: false, error: "Authorization tidak ditemukan." },
        401,
      );
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: {
          Authorization: authorization,
        },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse(
        { success: false, error: "Sesi pengguna tidak valid." },
        401,
      );
    }

    // 3. Validasi role admin
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error(`Gagal memeriksa role admin: ${profileError.message}`);
    }

    if (profile?.role !== "admin") {
      return jsonResponse(
        { success: false, error: "Akses hanya untuk admin." },
        403,
      );
    }

    // 4. Validasi payload
    const payload: RequestBody = await req.json();

    const userId = payload.user_id;
    const title = payload.title?.trim();
    const body = payload.body?.trim();

    if (!userId || !title || !body) {
      return jsonResponse(
        {
          success: false,
          error: "user_id, title, dan body wajib diisi.",
        },
        400,
      );
    }

    // 5. Ambil token mahasiswa
    const { data: tokenRows, error: tokenError } = await adminClient
      .from("push_tokens")
      .select("expo_push_token")
      .eq("user_id", userId);

    if (tokenError) {
      throw new Error(`Gagal mengambil token mahasiswa: ${tokenError.message}`);
    }

    if (!tokenRows || tokenRows.length === 0) {
      return jsonResponse(
        {
          success: false,
          error: "Mahasiswa belum mendaftarkan token notifikasi.",
        },
        404,
      );
    }

    const tokens = [
      ...new Set(
        tokenRows
          .map((row) => row.expo_push_token)
          .filter(
            (token): token is string =>
              typeof token === "string" && isValidExpoToken(token),
          ),
      ),
    ];

    if (tokens.length === 0) {
      return jsonResponse(
        {
          success: false,
          error: "Tidak ditemukan Expo Push Token yang valid.",
          total_tokens: tokenRows.length,
        },
        400,
      );
    }

    // 6. Simpan notifikasi ke database
    const { data: notification, error: notificationError } = await adminClient
      .from("notifications")
      .insert({
        user_id: userId,
        title,
        message: body,
        type: "announcement",
        is_read: false,
      })
      .select()
      .single();

    if (notificationError) {
      throw new Error(
        `Gagal menyimpan notifikasi: ${notificationError.message}`,
      );
    }

    // 7. Siapkan pesan Expo
    const messages = tokens.map((token) => ({
      to: token,
      sound: "default",
      title,
      body,
      data: {
        ...(payload.data ?? {}),
        notification_id: notification.id,
      },
    }));

    // 8. Kirim maksimal 100 pesan per batch
    const allTickets: unknown[] = [];
    const expoErrors: unknown[] = [];

    for (let i = 0; i < messages.length; i += 100) {
      const batch = messages.slice(i, i + 100);

      const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(batch),
      });

      const responseText = await expoResponse.text();

      let expoResult: any;

      try {
        expoResult = JSON.parse(responseText);
      } catch {
        expoResult = { raw_response: responseText };
      }

      if (!expoResponse.ok) {
        expoErrors.push({
          status: expoResponse.status,
          details: expoResult,
        });
        continue;
      }

      const tickets = Array.isArray(expoResult?.data)
        ? expoResult.data
        : expoResult?.data
          ? [expoResult.data]
          : [];

      allTickets.push(...tickets);

      if (!tickets.length) {
        expoErrors.push({
          error: "Expo tidak mengembalikan push ticket.",
          details: expoResult,
        });
      }
    }

    const failedTickets = allTickets.filter(
      (ticket: any) => ticket.status !== "ok",
    );

    const successCount = allTickets.filter(
      (ticket: any) => ticket.status === "ok",
    ).length;

    const success =
      expoErrors.length === 0 &&
      failedTickets.length === 0 &&
      successCount === tokens.length;

    return jsonResponse(
      {
        success,
        message: success
          ? "Notifikasi berhasil diteruskan ke Expo."
          : "Notifikasi tersimpan, tetapi sebagian pengiriman gagal.",
        notification_id: notification.id,
        total_tokens: tokens.length,
        successful_tickets: successCount,
        failed_tickets: failedTickets,
        expo_errors: expoErrors,
      },
      success ? 200 : 502,
    );
  } catch (error) {
    console.error("[PUSH FUNCTION ERROR]", error);

    return jsonResponse(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan pada server.",
      },
      500,
    );
  }
});
