-- Compras vira categoria padrão, e as sugeridas na importação já nascem com cor e ícone.
CREATE OR REPLACE FUNCTION private.default_names() RETURNS TABLE(pt text, en text, demo boolean)
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  values
    ('Assinaturas', 'Subscriptions', false),
    ('Contas', 'Bills', false),
    ('Impostos', 'Taxes', false),
    ('Educação', 'Education', false),
    ('Lazer', 'Leisure', false),
    ('Moradia', 'Housing', false),
    ('Mercado', 'Groceries', false),
    ('Alimentação', 'Dining', false),
    ('Saúde', 'Health', false),
    ('Transporte', 'Transport', false),
    ('Compras', 'Shopping', false),
    ('Outros', 'Other', false),
    ('Visitante', 'Guest', true),
    ('Salário', 'Salary', true),
    ('Aluguel', 'Rent', true),
    ('Celular', 'Cell phone', true),
    ('Notebook', 'Laptop', true),
    ('Supermercado', 'Supermarket', true),
    ('Feira', 'Farmers market', true),
    ('Almoço', 'Lunch', true),
    ('Cinema', 'Movies', true),
    ('Combustível', 'Fuel', true),
    ('Farmácia', 'Pharmacy', true),
    ('Show', 'Concert', true),
    ('Freela', 'Freelance work', true),
    ('Reserva de emergência', 'Emergency fund', true),
    ('Viagem', 'Trip', true);
$$;

CREATE OR REPLACE FUNCTION private.category_look() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_color text;
  v_icon text;
begin
  select t.color, t.icon into v_color, v_icon
  from (values
    ('assinaturas', 'subscriptions', 'purple', 'repeat'),
    ('contas', 'bills', 'blue', 'receipt'),
    ('impostos', 'taxes', 'gray', 'landmark'),
    ('educação', 'education', 'indigo', 'book'),
    ('lazer', 'leisure', 'pink', 'ticket'),
    ('moradia', 'housing', 'brown', 'home'),
    ('mercado', 'groceries', 'green', 'cart'),
    ('alimentação', 'dining', 'orange', 'food'),
    ('saúde', 'health', 'red', 'heart'),
    ('transporte', 'transport', 'teal', 'car'),
    ('outros', 'other', 'yellow', 'tag'),
    ('compras', 'shopping', 'indigo', 'bag'),
    ('roupas', 'clothes', 'purple', 'shirt'),
    ('viagens', 'travel', 'blue', 'plane'),
    ('cuidados pessoais', 'personal care', 'pink', 'drop'),
    ('pets', 'pets', 'brown', 'paw'),
    ('presentes', 'gifts', 'red', 'gift'),
    ('taxas e juros', 'fees and interest', 'gray', 'landmark')
  ) as t(pt, en, color, icon)
  where lower(btrim(new.name)) in (t.pt, t.en);
  new.color := coalesce(new.color, v_color,
    (array['green', 'blue', 'orange', 'purple', 'teal', 'pink', 'indigo', 'red', 'yellow', 'brown'])
      [1 + abs(coalesce(new.sort_order, 0)) % 10]);
  new.icon := coalesce(new.icon, v_icon, 'tag');
  return new;
end;
$$;

-- Quem já tem conta ganha Compras antes de Outros, no idioma das categorias que usa.
with target as (
  select p.user_id,
    exists (select 1 from public.categories c where c.user_id = p.user_id
      and c.name in (select en from private.default_names() where not demo and en <> pt)) as en,
    coalesce(
      (select min(c.sort_order) from public.categories c
        where c.user_id = p.user_id and c.archived_at is null and lower(c.name) in ('outros', 'other')),
      (select max(c.sort_order) + 1 from public.categories c where c.user_id = p.user_id),
      1) as place
  from public.profiles p
  where not exists (select 1 from public.categories c
    where c.user_id = p.user_id and lower(c.name) in ('compras', 'shopping'))
    and exists (select 1 from public.categories c where c.user_id = p.user_id)
),
moved as (
  update public.categories c set sort_order = c.sort_order + 1
  from target t where c.user_id = t.user_id and c.sort_order >= t.place
)
insert into public.categories (user_id, name, sort_order)
select user_id, case when en then 'Shopping' else 'Compras' end, place from target;
