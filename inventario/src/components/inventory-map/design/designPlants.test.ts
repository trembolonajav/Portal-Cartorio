import { describe, expect, it } from 'vitest';
import { designPlantKeyFor } from './designPlants';

describe('plantas do design', () => {
  it('reconhece os setores pelo nome, com ou sem acento', () => {
    expect(designPlantKeyFor({ name: 'Reconhecimento de Firma', type: 'SECTOR' })).toBe('reconhecimento');
    expect(designPlantKeyFor({ name: 'Procuração Pessoa Física', type: 'SECTOR' })).toBe('procuracao');
    expect(designPlantKeyFor({ name: 'Inventario', type: 'SECTOR' })).toBe('inventario');
    expect(designPlantKeyFor({ name: 'Térreo', type: 'FLOOR' })).toBe('terreo');
    expect(designPlantKeyFor({ name: '1º Andar', type: 'FLOOR' })).toBeNull();
    expect(designPlantKeyFor({ name: 'Escritura', type: 'SECTOR' })).toBeNull();
  });
});
