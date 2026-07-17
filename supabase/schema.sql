-- ===============================================
-- IRON TRACK — سكيما قاعدة البيانات
-- شغّل هذا الملف كامل في Supabase > SQL Editor > Run
-- ===============================================

create extension if not exists "pgcrypto";

-- جدول اللاعبين
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  pin text not null,
  gender text not null default 'male',          -- male / female
  age int not null default 20,
  height_cm numeric not null default 170,
  weight_kg numeric not null default 70,
  activity numeric not null default 1.375,      -- معامل النشاط
  goal text not null default 'cut',             -- cut / maintain / bulk
  created_at timestamptz default now()
);

-- سجل الوزن
create table if not exists weight_logs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references players(id) on delete cascade,
  weight_kg numeric not null,
  logged_at date not null default current_date
);

-- سجل الأكل اليومي
create table if not exists food_logs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references players(id) on delete cascade,
  log_date date not null default current_date,
  food_name text not null,
  grams numeric not null,
  calories numeric not null,
  protein numeric not null,
  carbs numeric not null,
  fat numeric not null,
  created_at timestamptz default now()
);

-- برنامج التمارين (الكورس اللي يدخله اللاعب)
create table if not exists program_exercises (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references players(id) on delete cascade,
  day_name text not null,          -- مثلا: Push / Pull / Legs
  exercise_name text not null,
  target_sets int not null default 3,
  target_reps text not null default '8-12',
  sort_order int not null default 0
);

-- سجل السيتات المنفذة
create table if not exists workout_logs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references players(id) on delete cascade,
  log_date date not null default current_date,
  day_name text not null,
  exercise_name text not null,
  set_number int not null,
  weight numeric not null,
  reps int not null,
  created_at timestamptz default now()
);

-- سجل الكارديو
create table if not exists cardio_logs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references players(id) on delete cascade,
  log_date date not null default current_date,
  activity_name text not null default 'كارديو',
  minutes int not null,
  calories numeric not null
);

-- فهارس للسرعة
create index if not exists idx_food_player_date on food_logs(player_id, log_date);
create index if not exists idx_workout_player_date on workout_logs(player_id, log_date);
create index if not exists idx_cardio_player_date on cardio_logs(player_id, log_date);
create index if not exists idx_weight_player on weight_logs(player_id, logged_at);
