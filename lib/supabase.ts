// lib/supabase.ts

import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mhzresliohwrthosxkoh.supabase.co';

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1oenJlc2xpb2h3cnRob3N4a29oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc4NzkwMDIsImV4cCI6MjA5MzQ1NTAwMn0.hq7c7bAQTxO26jezdXTzSEyS_2-5xy8LCz0dbJ_-rKU';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);