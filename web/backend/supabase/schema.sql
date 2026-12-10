create table if not exists medications (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists patients (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists prescriptions (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists pharmacies (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists adherence_records (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists reminder_records (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists push_subscriptions (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists adherence_unique_dose
on adherence_records ((data->>'prescriptionId'), (data->>'scheduledAt'));

-- The private backend uses the service role; clients must not access these tables directly.
alter table medications enable row level security;
alter table patients enable row level security;
alter table prescriptions enable row level security;
alter table pharmacies enable row level security;
alter table adherence_records enable row level security;
alter table reminder_records enable row level security;
alter table push_subscriptions enable row level security;

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists medications_set_updated_at on medications;
create trigger medications_set_updated_at
before update on medications
for each row execute function set_updated_at();

drop trigger if exists patients_set_updated_at on patients;
create trigger patients_set_updated_at
before update on patients
for each row execute function set_updated_at();

drop trigger if exists prescriptions_set_updated_at on prescriptions;
create trigger prescriptions_set_updated_at
before update on prescriptions
for each row execute function set_updated_at();

drop trigger if exists pharmacies_set_updated_at on pharmacies;
create trigger pharmacies_set_updated_at
before update on pharmacies
for each row execute function set_updated_at();

drop trigger if exists adherence_records_set_updated_at on adherence_records;
create trigger adherence_records_set_updated_at
before update on adherence_records
for each row execute function set_updated_at();

drop trigger if exists reminder_records_set_updated_at on reminder_records;
create trigger reminder_records_set_updated_at
before update on reminder_records
for each row execute function set_updated_at();

drop trigger if exists push_subscriptions_set_updated_at on push_subscriptions;
create trigger push_subscriptions_set_updated_at
before update on push_subscriptions
for each row execute function set_updated_at();
