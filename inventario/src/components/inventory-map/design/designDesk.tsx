import type { CSSProperties } from 'react';
import type { Asset } from '@/features/inventory-map/types/inventoryMap.types';

/*
 * Mesas do design com os patrimônios reais da estação.
 * O HTML da peça traz o equipamento desenhado pelo design (monitores, teclado, mouse,
 * gabinete). Aqui fica só o que a estação tem; o que sobra (notebook, impressora,
 * webcam, telefone…) aparece como ícone junto do cartão da estação.
 */

const text = (a: Asset) => [a.type, a.manufacturer, a.model, a.description].filter(Boolean).join(' ');

const EQUIP: { key: string; src: string; is: (a: Asset) => boolean }[] = [
  { key: 'monitor', src: 'monitor.png', is: (a) => /monitor|tela|display/i.test(a.type) },
  { key: 'teclado', src: 'teclado.png', is: (a) => /teclado|keyboard/i.test(a.type) },
  { key: 'mouse', src: 'mouse.png', is: (a) => /mouse/i.test(a.type) },
  { key: 'cpu', src: 'gabinete-torre.png', is: (a) => /cpu|gabinete|computador|desktop|torre/i.test(a.type) && !/notebook/i.test(a.type) },
];

/** Monitor, teclado, mouse ou gabinete. */
export const isBasicEquipment = (a: Asset) => EQUIP.some((eq) => eq.is(a));

/** Peça solta do design que é um equipamento (ex.: teclado em cima do balcão). */
export const equipmentPieceKind = (html?: string) => {
  const m = html?.match(/^<img src="\/pack\/([\w-]+\.png)"/);
  return m ? EQUIP.find((eq) => eq.src === m[1]) : undefined;
};

/** Móveis não viram ícone: já são o próprio desenho. */
export const isFurnitureAsset = (a: Asset) => /mobili[aá]rio/i.test(a.type) || /^(mesa|cadeira|divis[oó]ria|arm[aá]rio)/i.test(a.description);

const cache = new Map<string, { html: string; drawn: Set<string> }>();

/** HTML da mesa só com o equipamento que a estação tem, e os patrimônios desenhados. */
export const adaptDeskHtml = (html: string, assets: Asset[]) => {
  const key = `${html.length}:${html.slice(0, 80)}|${assets.map((a) => `${a.id}:${a.type}`).join(',')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const drawn = new Set<string>();
  let out = html;
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(`<div id="r">${html}</div>`, 'text/html');
    const root = doc.getElementById('r')!;
    for (const eq of EQUIP) {
      const imgs = [...root.querySelectorAll('img')].filter((img) => (img.getAttribute('src') ?? '').endsWith(`/${eq.src}`));
      if (imgs.length === 0) continue;
      const owned = assets.filter(eq.is);
      imgs.slice(owned.length).forEach((img) => img.remove());
      owned.slice(0, imgs.length).forEach((a) => drawn.add(a.id));
    }
    out = root.innerHTML;
  }
  const result = { html: out, drawn };
  if (cache.size > 300) cache.clear();
  cache.set(key, result);
  return result;
};

const ICONS: { is: (a: Asset) => boolean; src: string }[] = [
  { is: (a) => /notebook|laptop/i.test(a.type), src: '/pack/notebook.svg' },
  { is: (a) => /multifun/i.test(text(a)), src: '/pack/multifuncional.svg' },
  { is: (a) => /impressora|printer/i.test(a.type), src: '/pack/impressora.svg' },
  { is: (a) => /scanner/i.test(a.type), src: '/pack/ambiente/scanner-ava6plus.png' },
  { is: (a) => /biom|hamster|leitor/i.test(text(a)), src: '/pack/ambiente/leitor-biometrico-hamster-dx.png' },
  ...EQUIP.map((eq) => ({ is: eq.is, src: `/pack/${eq.src}` })),
];

const chipLabel = (a: Asset) => (/^outro$/i.test(a.type) ? a.description.replace(/^Outro\s*-\s*\d+\s*-\s*/i, '') : a.type);

/** Patrimônios da estação que não estão desenhados na mesa. */
export const ExtraItems = ({ assets, style }: { assets: Asset[]; style?: CSSProperties }) => {
  if (assets.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, alignItems: 'center', marginTop: 3, maxWidth: 230, ...style }}>
      {assets.map((a) => {
        const icon = ICONS.find((i) => i.is(a))?.src;
        const title = `${a.assetCode} · ${a.description}`;
        return icon ? (
          <span key={a.id} title={title} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 20, borderRadius: 4, background: 'rgba(255,255,255,.95)', border: '1px solid #DCD7CF' }}>
            <img src={icon} alt={a.type} style={{ maxWidth: 20, maxHeight: 16, objectFit: 'contain', display: 'block' }} />
          </span>
        ) : (
          <span key={a.id} title={title} style={{ fontSize: 9, lineHeight: '18px', padding: '0 5px', borderRadius: 4, background: 'rgba(255,255,255,.95)', border: '1px solid #DCD7CF', color: '#3E4652', whiteSpace: 'nowrap', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {chipLabel(a)}
          </span>
        );
      })}
    </div>
  );
};
