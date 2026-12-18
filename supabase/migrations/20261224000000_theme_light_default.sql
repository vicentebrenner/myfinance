-- Só claro e escuro; o claro é o padrão. Quem estava em "sistema" passa para o claro.
alter table public.profiles drop constraint profiles_theme_check;
update public.profiles set theme = 'light' where theme = 'system';
alter table public.profiles alter column theme set default 'light';
alter table public.profiles add constraint profiles_theme_check check (theme in ('light', 'dark'));
