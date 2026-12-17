import { supabase } from '../supabase';
import type { Api } from './types';

export const supabaseApi: Api = {
  async health() {
    const { error } = await supabase.auth.getSession();
    if (error) throw error;
    return 'ok';
  },
};
