import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Validate environment variables
if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase environment variables:')
  console.error('VITE_SUPABASE_URL:', supabaseUrl ? 'Set' : 'Missing')
  console.error('VITE_SUPABASE_ANON_KEY:', supabaseAnonKey ? 'Set' : 'Missing')
  throw new Error('Missing Supabase environment variables. Please check your .env.local file.')
}

// Auth emails link back here with their outcome in the URL hash. Read it before
// createClient(), which consumes and clears the hash.
const authHash = new URLSearchParams(window.location.hash.slice(1))
export const openedFromResetLink = authHash.get('type') === 'recovery'
export const authLinkError = authHash.get('error_description')

export const supabase = createClient(supabaseUrl, supabaseAnonKey)