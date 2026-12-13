// Login aman menggunakan NIM mahasiswa atau username admin.
// Deploy melalui Supabase CLI/Dashboard. SERVICE_ROLE hanya disimpan sebagai secret fungsi.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { login_id, password } = await req.json();
    if (typeof login_id !== 'string' || typeof password !== 'string' || !login_id.trim() || !password) {
      return new Response(JSON.stringify({ error: 'NIM/username dan password wajib diisi.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const url = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const adminClient = createClient(url, serviceKey);
    const id = login_id.trim();
    if (!/^[A-Za-z0-9._-]{3,40}$/.test(id)) throw new Error('Invalid login ID');
    const { data: profile, error: lookupError } = await adminClient.from('profiles').select('email').or(`nim.eq.${id},username.eq.${id}`).maybeSingle();
    if (lookupError || !profile?.email) throw new Error('ID pengguna atau password tidak sesuai.');
    const authClient = createClient(url, anonKey);
    const { data, error } = await authClient.auth.signInWithPassword({ email: profile.email, password });
    if (error || !data.session) throw new Error('ID pengguna atau password tidak sesuai.');
    return new Response(JSON.stringify({ access_token: data.session.access_token, refresh_token: data.session.refresh_token }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (_error) {
    return new Response(JSON.stringify({ error: 'Login gagal. Periksa NIM/username dan password.' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
