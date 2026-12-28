-- Compras ganha cor própria: tinha a mesma de Educação e as duas se misturavam no gráfico.
alter table public.categories drop constraint categories_color_check;
alter table public.categories add constraint categories_color_check check (color = any (array[
  'green', 'teal', 'blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'brown', 'lime', 'gray']));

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
    ('compras', 'shopping', 'lime', 'bag'),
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

-- Só quem não escolheu outra cor.
update public.categories set color = 'lime'
where lower(name) in ('compras', 'shopping') and color = 'indigo' and icon = 'bag';
