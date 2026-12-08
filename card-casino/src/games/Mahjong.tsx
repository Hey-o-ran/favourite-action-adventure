import { useState } from 'react';
import { useI18n } from '../i18n';
import { hasMove, isFree, newBoard, reshuffle, type Tile } from './mahjongRules';
import './mahjong.css';

const glyphs = ['🀇','🀈','🀉','🀊','🀋','🀌','🀍','🀎','🀏','🀙','🀚','🀛','🀜','🀝','🀞','🀟','🀠','🀡','🀐','🀑','🀒','🀓','🀔','🀕','🀖','🀗','🀘','🀀','🀁','🀂','🀃','🀄','🀅','🀆','🀢','🀣'];

export function Mahjong() {
  const { t } = useI18n();
  const [tiles, setTiles] = useState<Tile[]>(newBoard);
  const [selected, setSelected] = useState<number | null>(null);
  const visible = tiles.filter(tile => !tiles.some(other => other.row === tile.row && other.col === tile.col && other.layer > tile.layer));
  const moveAvailable = hasMove(tiles);

  function select(tile: Tile) {
    if (!isFree(tile, tiles)) return;
    if (selected === tile.id) { setSelected(null); return; }
    const first = tiles.find(item => item.id === selected);
    if (first && first.face === tile.face) {
      setTiles(tiles.filter(item => item.id !== first.id && item.id !== tile.id));
      setSelected(null);
    } else setSelected(tile.id);
  }

  return <section className="table mahjong">
    <h2>{t('game.mahjong.name')}</h2>
    <p>{t('mahjong.instructions')}</p>
    <p aria-live="polite">{tiles.length === 0 ? t('mahjong.won') : !moveAvailable ? t('mahjong.stuck') : t('mahjong.remaining', { count: tiles.length })}</p>
    <div className="mahjong-actions">
      <button type="button" onClick={() => { setTiles(newBoard()); setSelected(null); }}>{t('mahjong.new')}</button>
      <button type="button" disabled={tiles.length === 0} onClick={() => { setTiles(reshuffle(tiles)); setSelected(null); }}>{t('mahjong.shuffle')}</button>
    </div>
    <p>{t('mahjong.scroll')}</p>
    <div className="mahjong-scroll" role="region" aria-label={t('game.mahjong.name')} tabIndex={0}>
      <div className="mahjong-board">
        {visible.map(tile => <button
          key={tile.id} type="button"
          className={`mahjong-tile layer-${tile.layer}`}
          style={{ gridRow: tile.row + 1, gridColumn: tile.col + 1 }}
          disabled={!isFree(tile, tiles)}
          aria-pressed={selected === tile.id}
          aria-label={t('mahjong.tile', { face: tile.face + 1, row: tile.row + 1, col: tile.col + 1, layer: tile.layer + 1 })}
          onClick={() => select(tile)}
        ><span aria-hidden="true">{glyphs[tile.face]}</span><small>{tile.face + 1}</small></button>)}
      </div>
    </div>
  </section>;
}
