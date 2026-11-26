import type { Space } from '@/features/inventory-map/types/inventoryMap.types';

/*
 * Plantas do Térreo trazidas do design ("Portal Cartório planta reconhecimento").
 * As peças do design são itens do layout de cada setor (editáveis no editor de planta);
 * os guichês do Reconhecimento são estações desenhadas com a mesa do design.
 */

export type DesignPlantKey = 'reconhecimento' | 'procuracao' | 'inventario' | 'ata' | 'terreo';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Planta do design para um espaço, pelo nome (os ids mudam entre ambientes; os nomes não). */
export const designPlantKeyFor = (space?: Pick<Space, 'name' | 'type'> | null): DesignPlantKey | null => {
  if (!space) return null;
  const n = norm(space.name);
  if (space.type === 'FLOOR') return n === 'terreo' ? 'terreo' : null;
  if (n.startsWith('reconhecimento')) return 'reconhecimento';
  if (n.startsWith('procuracao')) return 'procuracao';
  if (n.startsWith('inventario')) return 'inventario';
  if (n.startsWith('ata notarial')) return 'ata';
  return null;
};
