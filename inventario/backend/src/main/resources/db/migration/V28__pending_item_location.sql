-- Pré-cadastro feito na conferência: guarda onde o item foi encontrado e a plaqueta, se houver.
--  * space_id: departamento (itens de uso do próprio departamento, sem pessoa);
--  * station_id: estação, quando o item é de uma estação específica.
alter table inventory.unregistered_stock_items add column if not exists space_id bigint references inventory.spaces(id);
alter table inventory.unregistered_stock_items add column if not exists station_id bigint references inventory.stations(id);
alter table inventory.unregistered_stock_items add column if not exists tag_number varchar(40);
