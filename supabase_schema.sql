create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  password text not null,
  supervisor_name text not null,
  booking_date text not null,
  booking_time text not null,
  created_at timestamptz not null default now()
);

alter table public.bookings enable row level security;

create policy "Public insert" on public.bookings for insert with check (true);
create policy "Read all" on public.bookings for select using (true);
create policy "Delete all" on public.bookings for delete using (true);
