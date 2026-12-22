-- Add optional price (IDR) column to public.ingredients
alter table public.ingredients
  add column if not exists price numeric(12, 2) check (price is null or price >= 0);
