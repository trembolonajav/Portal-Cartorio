import { describe, expect, it } from 'vitest';
import type { Asset } from '@/features/inventory-map/types/inventoryMap.types';
import { adaptDeskHtml, equipmentPieceKind } from './designDesk';

const a = (id: string, type: string) => ({ id, assetCode: id, type, description: type, status: 'ACTIVE' } as Asset);
const DESK = '<div style="x"><img src="/pack/gabinete-torre.png"><img src="/pack/mouse.png"><img src="/pack/teclado.png"><img src="/pack/monitor.png"><img src="/pack/monitor.png"></div>';

describe('mesa do design com os patrimônios reais', () => {
  it('desenha só o que a estação tem', () => {
    const { html, drawn } = adaptDeskHtml(DESK, [a('1', 'Monitor'), a('2', 'Teclado'), a('3', 'Mouse'), a('4', 'Notebook')]);
    expect(html.match(/monitor\.png/g)).toHaveLength(1);
    expect(html).not.toContain('gabinete-torre.png');
    expect([...drawn].sort()).toEqual(['1', '2', '3']);
  });

  it('reconhece equipamento solto do design', () => {
    expect(equipmentPieceKind('<img src="/pack/teclado.png" alt="">')?.src).toBe('teclado.png');
    expect(equipmentPieceKind('<img src="/pack/cadeira-giratoria.png">')).toBeUndefined();
  });
});
