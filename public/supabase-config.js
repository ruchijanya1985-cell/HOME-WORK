// =========================================================================
// Supabase Configuration File
// =========================================================================
// CRITICAL: REPLACE WITH YOUR SUPABASE PROJECT DETAILS BEFORE RUNNING IN PRODUCTION.
// You can find these credentials in your Supabase Dashboard under:
// Project Settings > API

const SUPABASE_URL = "https://your-project-id.supabase.co"; // REPLACE WITH YOUR SUPABASE PROJECT URL
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.your-anon-key"; // REPLACE WITH YOUR SUPABASE ANON KEY

// Export configuration to the global window object for standard CDN index.html consumption
if (typeof window !== 'undefined') {
  window.SUPABASE_CONFIG = {
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY
  };
}
