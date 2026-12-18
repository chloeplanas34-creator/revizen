// Configuration Supabase de RéviZen.
// La "clé publique" (anon / publishable) est faite pour être visible dans le navigateur :
// la sécurité vient des règles RLS (voir supabase-schema.sql).
// ⚠️ Ne mets JAMAIS ici la clé "service_role" / "secret".
window.REVIZEN_CONFIG = {
  SUPABASE_URL: "",       // ex : "https://abcdxyz.supabase.co"
  SUPABASE_ANON_KEY: ""   // ex : "eyJhbGciOi..." ou "sb_publishable_..."
};
