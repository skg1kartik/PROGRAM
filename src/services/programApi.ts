import { requireSupabase } from '../lib/supabase';

export type CreateTripInput = {
  title: string;
  destination: string;
  origin?: string;
  description?: string;
  starts_on?: string | null;
  ends_on?: string | null;
  budget_inr?: number | null;
  max_people?: number;
  interests?: string[];
};

export const programApi = {
  async signUpWithEmail(email: string, password: string, dateOfBirth: string) {
    const db = requireSupabase();
    return db.auth.signUp({ email, password, options: { data: { date_of_birth: dateOfBirth } } });
  },
  async signInWithEmail(email: string, password: string) {
    return requireSupabase().auth.signInWithPassword({ email, password });
  },
  async signOut() {
    return requireSupabase().auth.signOut();
  },
  async updateProfile(profile: { display_name?: string; username?: string; bio?: string; city?: string; college?: string; interests?: string[] }) {
    const db = requireSupabase();
    const { data: { user } } = await db.auth.getUser();
    if (!user) throw new Error('Sign in to update your profile.');
    return db.from('profiles').update(profile).eq('id', user.id).select().single();
  },
  async listTrips(destination?: string) {
    let query = requireSupabase().from('trips').select('*, organiser:profiles!trips_organiser_id_fkey(display_name, username, avatar_url)').eq('status', 'published').order('starts_on', { ascending: true, nullsFirst: false });
    if (destination) query = query.ilike('destination', `%${destination}%`);
    return query;
  },
  async createTrip(input: CreateTripInput) {
    const db = requireSupabase();
    const { data: { user } } = await db.auth.getUser();
    if (!user) throw new Error('Sign in before publishing a trip.');
    return db.from('trips').insert({ ...input, organiser_id: user.id }).select().single();
  },
  async requestToJoin(tripId: string, intro: string) {
    const db = requireSupabase();
    const { data: { user } } = await db.auth.getUser();
    if (!user) throw new Error('Sign in before requesting to join.');
    return db.from('trip_members').insert({ trip_id: tripId, user_id: user.id, intro, status: 'requested' }).select().single();
  },
  async decideJoinRequest(tripId: string, userId: string, status: 'approved' | 'declined') {
    return requireSupabase().from('trip_members').update({ status }).eq('trip_id', tripId).eq('user_id', userId).select().single();
  },
  async listTripMessages(tripId: string) {
    return requireSupabase().from('trip_messages').select('*, sender:profiles!trip_messages_sender_id_fkey(display_name, avatar_url)').eq('trip_id', tripId).order('created_at');
  },
  async sendTripMessage(tripId: string, body: string) {
    const db = requireSupabase();
    const { data: { user } } = await db.auth.getUser();
    if (!user) throw new Error('Sign in to send a message.');
    return db.from('trip_messages').insert({ trip_id: tripId, sender_id: user.id, body }).select().single();
  },
  subscribeToTripMessages(tripId: string, onMessage: (message: unknown) => void) {
    const db = requireSupabase();
    return db.channel(`trip:${tripId}:messages`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'trip_messages', filter: `trip_id=eq.${tripId}` }, payload => onMessage(payload.new))
      .subscribe();
  },
};
