import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error(
        "SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi."
    );
}

/**
 * Client khusus operasi backend tepercaya.
 *
 * PERINGATAN:
 * - Melewati RLS.
 * - Jangan digunakan untuk request pengguna secara langsung.
 * - Selalu validasi kepemilikan data sebelum melakukan operasi.
 * - Jangan pernah mengekspos client atau secret key ke frontend.
 */
export const supabaseAdmin = createClient(
    supabaseUrl,
    supabaseSecretKey,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
    }
);
