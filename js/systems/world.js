// WorldManager: los mercados se contagian entre sí y no estás solo en ellos (datos en js/data/events.js, D.links, y en
// js/data/laundry.js, D.rivals). Empieza con el dinero sucio, cuando ya hay mercados suficientes para notarlo.
//   EFECTO DOMINÓ -> una noticia fuerte en un sector trae otra, más floja, en el que depende de él
//   RIVALES       -> algunas mañanas, otro inversor se mete en uno de tus mercados
// Todo son eventos normales de mercado: mueven el precio de verdad y la PISTA los ve venir.
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data, T = SN.T;
  const open = (id) => { const m = S.run.markets[id]; return !!m && m.unlocked; };
  const room = (id) => S.run.markets[id].events.length < D.sim.maxEventsPerMarket;
  const label = (id) => D.marketLabel(id);

  const W = SN.World = {
    on() { return SN.Economy.dual && !(S.run && S.run.finale); },

    // ---------- Efecto dominó ----------
    domino(market, ev) {
      const link = D.links[ev.id];
      if (!link || ev.domino || ev.mine || !this.on()) return null;
      // (los rumores se contagian según lo que se espera de ellos; si el mercado de destino está lleno, no llega)
      const id = link.to;
      if (id === market || !open(id) || !room(id)) return null;
      const up = link.dir > 0;
      return SN.Market.addEvent(S.run.markets[id], {
        id: 'domino-' + ev.id, kind: 'trend', trend: link.dir * D.domino.trend, candles: D.domino.candles, domino: true, tone: up ? 'pos' : 'neg', art: ev.art,
        title: T('Efecto dominó: {mk} {dir}', { mk: label(id), dir: up ? '▲' : '▼' }),
        text: T('Todo empezó con «{x}».', { x: ev.title }),
        more: T('Cuando un mercado estornuda, el de al lado se resfría.'),
      });
    },

    // ---------- Rivales ----------
    // Cada mañana puede aparecer uno. who: para forzarlo (pruebas)
    rival(who) {
      const run = S.run, rng = S.rng;
      if (!this.on() || (!who && rng.next() >= D.rivals.rate)) return null;
      const mine = SN.Laundry.owned().filter((c) => !(SN.Laundry.company(c.id).gift && SN.Laundry.level(c.id) === 1));
      const pool = D.rivals.list.filter((r) => r.id !== run.lastRival && (r.id !== 'magnate' || mine.length));
      const r = who ? D.rivalById(who) : rng.pick(pool);
      run.lastRival = r.id;
      if (r.id === 'magnate') {
        const c = rng.pick(mine), k = Math.round(rng.range(r.bid[0], r.bid[1]) * 100) / 100;
        run.wash.bid = { id: c.id, k, day: run.day };
        this.news(r, { co: SN.Laundry.name(c.id), k }, c.id, { sym: 'none', what: T('Puedes vendérsela hoy, en La Lavandería.') });
        SN.Events.emit('rival:bid', { id: c.id, k });
        return r;
      }
      const ids = D.markets.filter((d) => open(d.id) && (r.id === 'analista' || room(d.id))).map((d) => d.id);
      if (!ids.length) return null;
      const id = rng.pick(ids);
      if (r.id === 'analista') {
        // No mueve nada: dice la verdad sobre lo que se espera (la misma previsión de la que sale la PISTA)
        const f = SN.Market.forecast(id);
        this.news(r, { mk: label(id), dir: f.z >= 0 ? T('subirá') : T('bajará') }, id, { tone: f.z >= 0 ? 'pos' : 'neg', what: T('Ella no mueve el precio. Solo acierta.') });
        return r;
      }
      const ev = Object.assign({}, r, { id: 'rival-' + r.id, art: r.id });
      for (const k of ['title', 'text', 'more', 'yesText', 'noText']) if (r[k]) ev[k] = fill(r[k], { mk: label(id) });
      SN.Market.addEvent(run.markets[id], ev);
      return r;
    },
    news(r, vars, market, extra) {
      SN.Events.emit('rival:news', Object.assign({ title: fill(r.title, vars), text: fill(r.text, vars), more: fill(r.more, vars), tone: r.tone, market, art: r.id, kind: 'rival' }, extra));
    },
  };
  function fill(t, vars) { return t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : '')); }

  SN.Events.on('market:event', ({ market, event }) => W.domino(market, event));
  SN.Events.on('day:changed', () => { if (S.run) W.rival(); });
})(window.SN);
