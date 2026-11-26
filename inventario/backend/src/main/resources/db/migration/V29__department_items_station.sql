-- "Itens do departamento": registro de uso geral de cada setor (móveis, filtro, impressoras
-- de uso comum...). Não é a estação de uma pessoa; no máximo um por setor.
alter table inventory.stations add column if not exists department_general boolean not null default false;
create unique index if not exists ux_stations_department_general
    on inventory.stations (space_id) where department_general;
