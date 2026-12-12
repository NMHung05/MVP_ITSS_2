import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-ref');

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

// Lời gọi đăng nhập đang chạy. _layout và các màn hình cùng gọi ensureAnonymousSession()
// lúc mở app; nếu mỗi lời gọi tự signInAnonymously() thì máy sẽ có 2 user khác nhau,
// và người vừa tạo nhóm có thể không còn là thành viên của nhóm đó.
let pendingSession: Promise<string | null> | null = null;

/**
 * Ensures the device has a stable anonymous Supabase user_id.
 * Returns the user_id if signed in, or null when Supabase is not configured yet.
 * Concurrent callers share one in-flight sign-in.
 */
export function ensureAnonymousSession(): Promise<string | null> {
  if (!pendingSession) {
    pendingSession = signInOnce().finally(() => {
      pendingSession = null;
    });
  }
  return pendingSession;
}

async function signInOnce(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.user?.id) {
    return session.user.id;
  }

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.warn('Anonymous sign-in failed:', error.message);
    return null;
  }
  return data.user?.id ?? null;
}
