(function () {
    const SUPABASE_URL = 'https://dekrjkvtoftwmzpceynd.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRla3Jqa3Z0b2Z0d216cGNleW5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI5NTg1NDgsImV4cCI6MjA3ODUzNDU0OH0.RrdgVIld6ccyw0BOjzmNINNUo1Ewls4na3PQAn6bVus';
    function initSupabaseClient() {
        if (typeof window.supabase === 'undefined') {
            console.log('Waiting for Supabase library...');
            setTimeout(initSupabaseClient, 50);
            return;
        }
        window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
                autoRefreshToken: true,
                persistSession: true,
                detectSessionInUrl: true,
                storage: window.localStorage,
                storageKey: 'sb-dekrjkvtoftwmzpceynd-auth-token'
            }
        });
        console.log('Supabase client initialized');
        window.supabaseClient.auth.getSession().then(({ data: { session } }) => {
            if (session) {
                console.log('Existing session found:', session.user.id);
            } else {
                console.log('No existing session');
            }
        });
    }
    initSupabaseClient();
})();