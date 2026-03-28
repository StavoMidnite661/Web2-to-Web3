import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://xdhlobkjomilnwjhoucx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhkaGxvYmtqb21pbG53amhvdWN4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMxNzU3MDYsImV4cCI6MjA3ODc1MTcwNn0.TvoSAP0KPdSkR0AtYImJ_SWpX94BjWrzLRnns8ItyUc';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
