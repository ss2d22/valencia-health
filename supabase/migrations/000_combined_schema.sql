CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS duels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  member_a UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  member_b UUID REFERENCES profiles(id) ON DELETE SET NULL,
  invite_code TEXT NOT NULL UNIQUE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  CONSTRAINT different_members CHECK (member_a != member_b)
);

CREATE INDEX IF NOT EXISTS idx_duels_invite_code ON duels(invite_code);
CREATE INDEX IF NOT EXISTS idx_duels_member_a ON duels(member_a);
CREATE INDEX IF NOT EXISTS idx_duels_member_b ON duels(member_b);

CREATE TABLE IF NOT EXISTS daily_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  duel_id UUID REFERENCES duels(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  date_local DATE NOT NULL,
  steps INTEGER NOT NULL DEFAULT 0,
  active_calories_kcal DECIMAL NOT NULL DEFAULT 0,
  total_workout_minutes INTEGER NOT NULL DEFAULT 0,
  intensity_minutes INTEGER NOT NULL DEFAULT 0,
  total_sleep_minutes INTEGER NOT NULL DEFAULT 0,
  sleep_start_local TIMESTAMPTZ,
  sleep_end_local TIMESTAMPTZ,
  sleep_consistency_score DECIMAL,
  resting_hr INTEGER,
  hrv DECIMAL,
  vo2_max DECIMAL,
  move_score DECIMAL NOT NULL DEFAULT 0,
  train_score DECIMAL NOT NULL DEFAULT 0,
  recover_score DECIMAL NOT NULL DEFAULT 0,
  vitals_bonus DECIMAL NOT NULL DEFAULT 0,
  total_score DECIMAL NOT NULL DEFAULT 0,
  payload_json JSONB NOT NULL,
  source TEXT NOT NULL,
  device_type TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_daily_metrics_duel_date ON daily_metrics(duel_id, date_local DESC);
CREATE INDEX IF NOT EXISTS idx_daily_metrics_user_date ON daily_metrics(user_id, date_local DESC);
CREATE UNIQUE INDEX idx_daily_metrics_duel_user_date ON daily_metrics(duel_id, user_id, date_local) WHERE duel_id IS NOT NULL;
CREATE UNIQUE INDEX idx_daily_metrics_solo_user_date ON daily_metrics(user_id, date_local) WHERE duel_id IS NULL;

CREATE TABLE IF NOT EXISTS workouts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  daily_metric_id UUID NOT NULL REFERENCES daily_metrics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workout_type TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL,
  active_calories DECIMAL NOT NULL DEFAULT 0,
  total_calories DECIMAL NOT NULL DEFAULT 0,
  distance_meters DECIMAL,
  avg_heart_rate INTEGER,
  max_heart_rate INTEGER,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workouts_daily_metric ON workouts(daily_metric_id);
CREATE INDEX IF NOT EXISTS idx_workouts_user_time ON workouts(user_id, start_time DESC);

CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  duel_id UUID NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  awarded_for TEXT NOT NULL,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  redemption_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tickets_owner ON tickets(owner_user_id, redeemed_at);
CREATE INDEX IF NOT EXISTS idx_tickets_duel ON tickets(duel_id);

CREATE TABLE IF NOT EXISTS recaps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  duel_id UUID NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
  date_local DATE NOT NULL,
  recap_text TEXT NOT NULL,
  model_version TEXT NOT NULL,
  safety_flags TEXT[] DEFAULT '{}',
  user_rating INTEGER,
  user_feedback TEXT,
  opik_trace_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(duel_id, date_local)
);

CREATE INDEX IF NOT EXISTS idx_recaps_duel_date ON recaps(duel_id, date_local DESC);

CREATE TABLE IF NOT EXISTS baselines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ NOT NULL,
  steps_distribution JSONB NOT NULL,
  calories_distribution JSONB NOT NULL,
  workout_minutes_distribution JSONB NOT NULL,
  sleep_duration_distribution JSONB NOT NULL,
  sleep_consistency_distribution JSONB NOT NULL,
  resting_hr_baseline DECIMAL,
  hrv_baseline DECIMAL,
  vo2_max_baseline DECIMAL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_baselines_user ON baselines(user_id, valid_until DESC);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE duels ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE recaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE baselines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can read profiles of duel opponents" ON profiles FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM duels
    WHERE (duels.member_a = auth.uid() AND duels.member_b = profiles.id)
       OR (duels.member_b = auth.uid() AND duels.member_a = profiles.id)
  )
);

CREATE POLICY "Users can read own duels" ON duels FOR SELECT USING (auth.uid() = member_a OR auth.uid() = member_b);
CREATE POLICY "Users can create duels" ON duels FOR INSERT WITH CHECK (auth.uid() = member_a);
CREATE POLICY "Users can update own duels" ON duels FOR UPDATE USING (auth.uid() = member_a OR auth.uid() = member_b);

CREATE POLICY "Users can read duel and solo metrics" ON daily_metrics FOR SELECT USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM duels
    WHERE duels.id = daily_metrics.duel_id
    AND (duels.member_a = auth.uid() OR duels.member_b = auth.uid())
  )
);
CREATE POLICY "Users can insert own metrics" ON daily_metrics FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND (
    duel_id IS NULL
    OR EXISTS (
      SELECT 1 FROM duels
      WHERE duels.id = duel_id
      AND (duels.member_a = auth.uid() OR duels.member_b = auth.uid())
    )
  )
);
CREATE POLICY "Users can update own metrics" ON daily_metrics FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can read own workouts" ON workouts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own workouts" ON workouts FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can read duel tickets" ON tickets FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM duels
    WHERE duels.id = tickets.duel_id
    AND (duels.member_a = auth.uid() OR duels.member_b = auth.uid())
  )
);
CREATE POLICY "Users can update own tickets" ON tickets FOR UPDATE USING (auth.uid() = owner_user_id);

CREATE POLICY "Users can read duel recaps" ON recaps FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM duels
    WHERE duels.id = recaps.duel_id
    AND (duels.member_a = auth.uid() OR duels.member_b = auth.uid())
  )
);
CREATE POLICY "Users can rate recaps from their duels" ON recaps FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM duels
    WHERE duels.id = recaps.duel_id
    AND (duels.member_a = auth.uid() OR duels.member_b = auth.uid())
  )
);

CREATE POLICY "Users can read own baselines" ON baselines FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own baselines" ON baselines FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, timezone)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'timezone', 'UTC')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    display_name = COALESCE(profiles.display_name, EXCLUDED.display_name),
    updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.profiles (id, email, display_name, timezone)
SELECT u.id, u.email, COALESCE(u.raw_user_meta_data->>'display_name', split_part(u.email, '@', 1)), 'UTC'
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT (id) DO NOTHING;
