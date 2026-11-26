import type { CSSProperties } from 'react';
import type { Asset } from '@/features/inventory-map/types/inventoryMap.types';

/*
 * Mesa de guichê do design do Reconhecimento (200 × 290), desenhada com os
 * patrimônios da estação. Estilos copiados do design "Planta Reconhecimento de Firma".
 */

const P = (name: string) => `/pack/${name}`;
const assetText = (a: Asset) => [a.type, a.manufacturer, a.model, a.description].filter(Boolean).join(' ');
const isPrinter = (a: Asset) => /impressora|printer/i.test(`${a.type} ${a.description}`);
const isSeal = (a: Asset) => /argox|etiqueta|selo/i.test(assetText(a));

export const GUICHE_W = 200;
export const GUICHE_H = 290;

/** O que o design desenha em cada guichê, a partir dos patrimônios da estação. */
const guicheFlags = (assets: Asset[]) => {
  const printers = assets.filter(isPrinter);
  const seals = printers.filter(isSeal);
  const bios = assets.filter((a) => /biom[eé]tr|hamster|fingertech|nitgen|hfdu06/i.test(assetText(a)));
  return {
    // Impressora de recibo à esquerda; com duas Argox, a segunda ocupa esse lugar.
    printer: printers.length > seals.length || seals.length >= 2,
    seal: seals.length > 0,
    monitor: assets.some((a) => /monitor|tela|display/i.test(a.type)),
    cpu: assets.some((a) => /cpu|gabinete|computador|desktop|torre/i.test(a.type)),
    scanner: assets.some((a) => /scanner/i.test(a.type)),
    keyboard: assets.some((a) => /teclado|keyboard/i.test(a.type)),
    mouse: assets.some((a) => /mouse/i.test(a.type)),
    bio: bios.length >= 1,
    bio2: bios.length >= 2,
  };
};

/** Patrimônios que a mesa do guichê desenha (o resto vira ícone junto do cartão). */
export const guicheDrawn = (assets: Asset[]) => {
  const drawn = new Set<string>();
  const first = (list: Asset[], n = 1) => list.slice(0, n).forEach((a) => drawn.add(a.id));
  const printers = assets.filter(isPrinter);
  const seals = printers.filter(isSeal);
  const others = printers.filter((a) => !isSeal(a));
  first(seals);
  if (others.length) first(others); else if (seals.length >= 2) drawn.add(seals[1].id);
  first(assets.filter((a) => /monitor|tela|display/i.test(a.type)));
  first(assets.filter((a) => /cpu|gabinete|computador|desktop|torre/i.test(a.type)));
  first(assets.filter((a) => /scanner/i.test(a.type)));
  first(assets.filter((a) => /teclado|keyboard/i.test(a.type)));
  first(assets.filter((a) => /mouse/i.test(a.type)));
  first(assets.filter((a) => /biom[eé]tr|hamster|fingertech|nitgen|hfdu06/i.test(assetText(a))), 2);
  return drawn;
};

export const designLabelBox: CSSProperties = {
  boxSizing: 'border-box', border: '1px solid #DCD7CF', background: 'rgba(255,255,255,.95)',
  borderRadius: 6, padding: '2px 8px', boxShadow: '0 1px 2px rgba(0,0,0,.08)',
};

export const DesignLabel = ({ code, sub, state, style }: { code: string; sub: string; state: 'normal' | 'search' | 'attention'; style?: CSSProperties }) => (
  <div style={{ ...designLabelBox, ...style }}>
    <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.25, color: state === 'attention' ? '#B4342B' : state === 'search' ? '#5B4A28' : '#1B2430' }}>{code}</div>
    <div style={{ fontSize: 11, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: state === 'attention' ? '#B4342B' : state === 'search' ? '#8A6E32' : '#5C6675' }}>{sub}</div>
  </div>
);

/** Conteúdo do guichê, em coordenadas locais (0..200 × 0..290). */
const GuicheDesk = ({ assets }: { assets: Asset[] }) => {
  const s = guicheFlags(assets);
  return (
    <>
      <img src={P('cadeira-giratoria.png')} alt="" style={{ position: 'absolute', left: 73, top: 58, width: 54, display: 'block', transform: 'rotate(180deg)', filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.45))' }} />
      <div style={{ position: 'absolute', left: 0, top: 118, width: 200, height: 116, transform: 'rotate(180deg)', filter: 'drop-shadow(0 -5px 6px rgba(0,0,0,.5))' }}>
        <img src={P('mesa-reta-recorte.png')} alt="" style={{ width: 200, display: 'block' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, top: 118, width: 200, height: 116 }}>
        {s.printer && (
          <div style={{ position: 'absolute', left: 8, top: 58, width: 30, height: 34, overflow: 'hidden' }}>
            <img src={P('ambiente/conjunto-impressoras-modernas.png')} alt="" style={{ position: 'absolute', left: '-128.4%', top: '-51.46%', width: '349.1%', maxWidth: 'none', display: 'block' }} />
          </div>
        )}
        {s.monitor && <img src={P('monitor.png')} alt="" style={{ position: 'absolute', left: 50, top: 66, width: 96, display: 'block', transform: 'rotate(180deg)' }} />}
        {s.cpu && <img src={P('gabinete-torre.png')} alt="" style={{ position: 'absolute', left: 176, top: 58, width: 16, display: 'block' }} />}
        {s.seal && (
          <div style={{ position: 'absolute', left: 148, top: 58, width: 26, height: 31, overflow: 'hidden' }}>
            <img src={P('ambiente/conjunto-impressoras-modernas.png')} alt="" style={{ position: 'absolute', left: '-239.08%', top: '-50.96%', width: '353.1%', maxWidth: 'none', display: 'block' }} />
          </div>
        )}
        {s.scanner && <img src={P('ambiente/scanner-ava6plus.png')} alt="" style={{ position: 'absolute', left: 8, top: 22, width: 48, height: 28, objectFit: 'contain', display: 'block' }} />}
        {s.keyboard && <img src={P('teclado.png')} alt="" style={{ position: 'absolute', left: 60, top: 24, width: 80, display: 'block' }} />}
        {s.mouse && <img src={P('mouse.png')} alt="" style={{ position: 'absolute', left: 146, top: 26, width: 12, display: 'block' }} />}
        {s.bio && <img src={P('ambiente/leitor-biometrico-hamster-dx.png')} alt="" style={{ position: 'absolute', left: 166, top: 20, width: 18, height: 28, objectFit: 'contain', display: 'block' }} />}
        {s.bio2 && <img src={P('ambiente/leitor-biometrico-hamster-dx.png')} alt="" style={{ position: 'absolute', left: 8, top: 20, width: 18, height: 28, objectFit: 'contain', display: 'block' }} />}
      </div>
      {(
        <div style={{ position: 'absolute', left: 75, top: 246, width: 50, height: 66, overflow: 'hidden', transform: 'rotate(180deg)', filter: 'drop-shadow(0 -3px 3px rgba(0,0,0,.45))' }}>
          <img src={P('ambiente/cadeira-escritorio-topo.png')} alt="" style={{ position: 'absolute', left: '-99.36%', top: '-42.55%', width: '298.9%', maxWidth: 'none', display: 'block' }} />
        </div>
      )}
    </>
  );
};

export default GuicheDesk;
