alter table expenses enable row level security;
alter table receipts enable row level security;
alter table categories enable row level security;

drop policy if exists "profiles are viewable" on profiles;

create policy "profiles are self readable" on profiles
  for select using (auth.uid() = id);
create policy "profiles are self writable" on profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "expenses are owner readable" on expenses
  for select using (auth.uid() = user_id);
create policy "expenses are owner insertable" on expenses
  for insert with check (auth.uid() = user_id);
create policy "expenses are owner updatable" on expenses
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "expenses are owner deletable" on expenses
  for delete using (auth.uid() = user_id);

create policy "receipts are owner readable" on receipts
  for select using (auth.uid() = user_id);
create policy "receipts are owner insertable" on receipts
  for insert with check (auth.uid() = user_id);
create policy "receipts are owner updatable" on receipts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "receipts are owner deletable" on receipts
  for delete using (auth.uid() = user_id);

create policy "categories are owner readable" on categories
  for select using (auth.uid() = user_id);
create policy "categories are owner insertable" on categories
  for insert with check (auth.uid() = user_id);
create policy "categories are owner updatable" on categories
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "categories are owner deletable" on categories
  for delete using (auth.uid() = user_id);
