// One Supabase client shared by the login page and the app.
// The publishable key is meant to be public: Row Level Security protects the data.
// NEVER put the secret / service_role key here.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

const SUPABASE_URL = "https://fokakdgegusnrgrrbjdx.supabase.co";
const SUPABASE_KEY = "sb_publishable_F-7iyyjegL4-JML4zitdtQ_AvkfS8br";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
