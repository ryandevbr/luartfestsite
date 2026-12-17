create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.grant_admin_on_confirm()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if lower(new.email) = 'ryan@gmail.com' and new.email_confirmed_at is not null then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.grant_admin_on_confirm() from public, anon, authenticated;
create trigger on_auth_user_admin_grant after insert or update of email_confirmed_at on auth.users
for each row execute function public.grant_admin_on_confirm();

create table public.rental_pieces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Outros',
  image_url text,
  notes text,
  created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku_code text not null unique,
  category text not null,
  description text not null default '',
  price numeric(10,2) not null default 0,
  sale_price numeric(10,2),
  images text[] not null default '{}',
  image_url text,
  kit_items jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table public.event_gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  image_url text not null,
  event_date date,
  created_at timestamptz not null default now()
);
create table public.store_settings (
  id integer primary key default 1,
  whatsapp text not null,
  instagram text not null,
  hero_eyebrow text not null,
  hero_title text not null,
  hero_subtitle text not null,
  service_info text not null,
  service_hours text not null,
  service_area text not null,
  updated_at timestamptz not null default now(),
  constraint store_settings_single_row check (id = 1)
);

grant select on public.rental_pieces, public.products, public.event_gallery, public.store_settings to anon, authenticated;
grant insert, update, delete on public.rental_pieces, public.products, public.event_gallery, public.store_settings to authenticated;
grant all on public.rental_pieces, public.products, public.event_gallery, public.store_settings to service_role;

alter table public.rental_pieces enable row level security;
alter table public.products enable row level security;
alter table public.event_gallery enable row level security;
alter table public.store_settings enable row level security;

create policy "Public read pieces" on public.rental_pieces for select to anon, authenticated using (true);
create policy "Admins insert pieces" on public.rental_pieces for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update pieces" on public.rental_pieces for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete pieces" on public.rental_pieces for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public read products" on public.products for select to anon, authenticated using (true);
create policy "Admins insert products" on public.products for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update products" on public.products for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete products" on public.products for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public read gallery" on public.event_gallery for select to anon, authenticated using (true);
create policy "Admins insert gallery" on public.event_gallery for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update gallery" on public.event_gallery for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete gallery" on public.event_gallery for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public read settings" on public.store_settings for select to anon, authenticated using (true);
create policy "Admins insert settings" on public.store_settings for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update settings" on public.store_settings for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public read media files" on storage.objects for select to anon, authenticated using (bucket_id = 'media');
create policy "Admins upload media files" on storage.objects for insert to authenticated with check (bucket_id = 'media' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete media files" on storage.objects for delete to authenticated using (bucket_id = 'media' and (select public.has_role((select auth.uid()), 'admin')));

insert into public.store_settings (id, whatsapp, instagram, hero_eyebrow, hero_title, hero_subtitle, service_info, service_hours, service_area) values
(1, '5531997515006', 'festluart', 'Festas e Decoração',
 'Do kit que você mesma monta ao evento completo, com a mesma delicadeza.',
 'Decoração de casamentos, 15 anos, chás e festas em geral, cerimonial, som ambiente, boate e locação Pegue e Monte — tudo em um só lugar.',
 'Atendimento pelo WhatsApp. Retirada e devolução dos kits com horário combinado.',
 'Segunda a sábado',
 'Belo Horizonte e região');