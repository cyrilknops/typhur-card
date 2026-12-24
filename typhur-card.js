/*
 * Typhur Card — a Home Assistant dashboard card for Typhur Sync meat thermometers.
 * Works with the "typhur" custom integration (github.com/cyrilknops/typhur).
 * One file, no build step.
 */
const CARD_VERSION = '2026.12.24';

const I18N = {
  en: {
    busy: 'Cooking', done: 'Done', on: 'On', idle: 'Not in use', ready: 'Ready at {t}', warming: 'Warming up',
    no_target: 'No target set', at_temp: 'At temperature', oven: 'oven {v}', of: 'of {v}', no_device: 'No Typhur thermometer found. Add the Typhur integration first.',
    dark: 'Dark', bright: 'Bright', probe: 'Probe {n}', target: 'target', last: 'Last {h}', hour: 'hour', hours: 'hours',
    e_device: 'Thermometer', e_name: 'Name (optional)', e_graph: 'Show graph', e_hours: 'Graph: hours',
  },
  nl: {
    busy: 'Bezig', done: 'Klaar', on: 'Aan', idle: 'Niet in gebruik', ready: 'Klaar om {t}', warming: 'Warmt op',
    no_target: 'Geen doel ingesteld', at_temp: 'Op temperatuur', oven: 'oven {v}', of: 'van {v}', no_device: 'Geen Typhur-thermometer gevonden. Voeg eerst de Typhur-integratie toe.',
    dark: 'Donker', bright: 'Licht', probe: 'Sonde {n}', target: 'doel', last: 'Laatste {h}', hour: 'uur', hours: 'uur',
    e_device: 'Thermometer', e_name: 'Naam (optioneel)', e_graph: 'Grafiek tonen', e_hours: 'Grafiek: uren',
  },
};
const PROBE_COLORS = ['#B9875A', '#5B7A8C', '#6E8B5A', '#A0607A'];
const BAD = ['unavailable', 'unknown', ''];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function lang(hass) {
  const l = (hass && ((hass.locale && hass.locale.language) || hass.language)) || 'en';
  return l.startsWith('nl') ? 'nl' : 'en';
}
function t(hass, key, vars = {}) {
  const s = (I18N[lang(hass)] || I18N.en)[key] || I18N.en[key] || key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
function num(hass, v, d = 0) {
  return Number.isFinite(v) ? v.toLocaleString(lang(hass) === 'nl' ? 'nl-BE' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
}

/** All Typhur devices with their probes: { id, name, probes: { color: { temperature: entity_id, ... } }, base } */
function typhurDevices(hass) {
  const out = new Map();
  for (const [id, e] of Object.entries(hass.entities || {})) {
    if (e.platform !== 'typhur' || !e.device_id) continue;
    const st = hass.states[id];
    if (!st) continue;
    if (!out.has(e.device_id)) {
      const d = (hass.devices || {})[e.device_id] || {};
      out.set(e.device_id, { id: e.device_id, name: String(d.name_by_user || d.name || 'Typhur'), probes: {}, base: {} });
    }
    const dev = out.get(e.device_id);
    const key = String(e.translation_key || '');
    const probe = st.attributes.probe;
    if (probe) {
      const p = (dev.probes[probe] = dev.probes[probe] || { color: probe });
      p[key.replace(/^probe_/, '')] = id;
    } else dev.base[key] = id;
  }
  return [...out.values()];
}
function probeOrder(colors) {
  const rank = (c) => { const i = ['dark', 'bright'].indexOf(c); return i < 0 ? 9 : i; };
  return colors.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, undefined, { numeric: true }));
}
function probeLabel(hass, c) {
  if (c === 'dark' || c === 'bright') return t(hass, c);
  const m = /^probe(\d+)$/.exec(c);
  return m ? t(hass, 'probe', { n: m[1] }) : c.charAt(0).toUpperCase() + c.slice(1);
}

const CSS = `
:host { --tc-accent: var(--typhur-accent, #B9875A); --tc-ok: var(--success-color, #6E8B5A); --tc-soft: var(--secondary-background-color, #EEF0EC); }
ha-card { padding: 16px; overflow: hidden; }
.hero { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-radius: 16px; background: var(--tc-soft); }
.hero.busy { background: color-mix(in srgb, var(--tc-accent) 18%, var(--card-background-color, #fff)); }
.hero.done { background: color-mix(in srgb, var(--tc-ok) 18%, var(--card-background-color, #fff)); }
.hero svg { width: 64px; height: 64px; flex: none; overflow: visible; }
.hero .name { font-size: 17px; font-weight: 600; color: var(--primary-text-color); }
.hero .state { font-size: 14px; font-weight: 600; color: var(--secondary-text-color); }
.hero.busy .state { color: var(--tc-accent); }
.hero.done .state { color: var(--tc-ok); }
.row { display: flex; align-items: center; gap: 12px; padding: 10px 2px; border-bottom: 1px solid var(--divider-color, #D6DAD4); }
.row:last-of-type { border-bottom: 0; }
.row .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
.row .txt { flex: 1; min-width: 0; }
.row b { display: block; font-size: 15px; font-weight: 600; color: var(--primary-text-color); }
.row span { font-size: 13px; color: var(--secondary-text-color); }
.row .val { font-size: 18px; font-weight: 600; white-space: nowrap; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
.row .val small { font-size: 13px; font-weight: 500; color: var(--secondary-text-color); }
.probe { width: 22px; height: 40px; flex: none; }
.probe .grip { fill: var(--primary-text-color); opacity: .85; }
.probe .rod { fill: var(--tc-soft); stroke: var(--divider-color, #D6DAD4); stroke-width: 1; }
.probe .fill { fill: var(--tc-accent); }
.probe.ok .fill { fill: var(--tc-ok); }
.empty { color: var(--secondary-text-color); font-size: 14px; padding: 8px 2px; }
.graph { margin-top: 12px; }
.graph svg { width: 100%; height: auto; display: block; }
.graph .grid { stroke: var(--divider-color, #D6DAD4); stroke-width: 1; }
.graph .lbl { fill: var(--secondary-text-color); font-size: 10px; font-family: inherit; }
.graph .tgt { stroke-dasharray: 4 4; stroke-width: 1.5; fill: none; opacity: .8; }
.graph .ln { fill: none; stroke-width: 2.2; stroke-linejoin: round; stroke-linecap: round; }
.graph .cap { font-size: 12px; color: var(--secondary-text-color); margin-bottom: 4px; }
/* drawing */
.board { fill: var(--tc-soft); stroke: var(--divider-color, #D6DAD4); stroke-width: 1.4; }
.meat { fill: #C9826B; stroke: #A9604B; stroke-width: 1.4; }
.fat { fill: none; stroke: #F1D2C2; stroke-width: 1.6; stroke-linecap: round; }
.pin { stroke: var(--secondary-text-color); stroke-width: 2.2; stroke-linecap: round; }
.knob { fill: var(--tc-soft); stroke: var(--divider-color, #D6DAD4); }
.heat { fill: none; stroke: var(--tc-accent); stroke-width: 1.6; stroke-linecap: round; opacity: 0; transform-box: fill-box; }
.hero.busy .heat { animation: tc-heat 2s ease-in-out infinite; }
@keyframes tc-heat { 0%, 100% { opacity: .2; transform: translateY(2px); } 50% { opacity: 1; transform: translateY(-2px); } }
@media (prefers-reduced-motion: reduce) { .hero.busy .heat { animation: none; opacity: .8; } }
`;

const MEAT_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="46" width="52" height="8" rx="3" class="board"/>
  <path d="M12 44 c-2 -10 6 -18 18 -18 c12 0 22 6 22 14 c0 4 -3 6 -8 6 h-28 c-2 0 -4 -1 -4 -2 z" class="meat"/>
  <path d="M20 38 q6 -4 12 -1 M30 33 q6 -2 11 1" class="fat"/>
  <path d="M24 30 v-20" class="pin"/><rect x="21" y="4" width="6" height="8" rx="2.5" class="knob"/>
  <path d="M40 32 v-18" class="pin"/><rect x="37" y="8" width="6" height="8" rx="2.5" class="knob"/>
  <path d="M14 22 q2 -3 0 -6 M50 24 q2 -3 0 -6" class="heat"/></svg>`;

function probeSvg(pct, ok, color) {
  const h = Math.max(4, Math.min(100, pct)) * 0.44;
  const fill = color && !ok ? ` style="fill:${color}"` : '';
  return `<svg viewBox="0 0 24 64" aria-hidden="true" class="probe${ok ? ' ok' : ''}"><rect x="7" y="2" width="10" height="13" rx="4" class="grip"/>
    <path d="M9.5 15 h5 v40 l-2.5 6 l-2.5 -6 z" class="rod"/><rect x="10.5" y="${59 - h}" width="3" height="${h}" rx="1.5" class="fill"${fill}/></svg>`;
}

class TyphurCard extends HTMLElement {
  static getConfigElement() { return document.createElement('typhur-card-editor'); }

  static getStubConfig(hass) {
    const dev = hass ? typhurDevices(hass)[0] : null;
    return dev ? { device_id: dev.id } : {};
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._history = null;
    this._histAt = 0;
    this._sig = '';
  }

  setConfig(config) {
    if (config && config.hours != null && !(Number(config.hours) > 0)) throw new Error('hours must be a number above 0');
    this._config = { show_graph: true, hours: 1, ...(config || {}) };
    this._sig = '';
    this._history = null;
    this._histAt = 0;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() { return this._config && this._config.show_graph === false ? 3 : 5; }

  getGridOptions() { return { columns: 12, min_columns: 6, rows: this._config && this._config.show_graph === false ? 3 : 5 }; }

  _device() {
    const devs = typhurDevices(this._hass);
    return devs.find((d) => d.id === this._config.device_id) || (this._config.device_id ? null : devs[0]) || null;
  }

  _values(p) {
    const st = (id) => id && this._hass.states[id];
    const n = (id) => { const s = st(id); return s && !BAD.includes(s.state) ? Number(s.state) : NaN; };
    const ready = st(p.ready_at);
    const reached = st(p.target_reached);
    const temp = n(p.temperature);
    return {
      temp, target: n(p.target), ambient: n(p.ambient),
      readyAt: ready && !BAD.includes(ready.state) ? new Date(ready.state) : null,
      reached: !!(reached && reached.state === 'on'),
      on: Number.isFinite(temp),
    };
  }

  // Only render when a state of this device changed (or the language or theme)
  _signature(dev) {
    let s = `${lang(this._hass)}|${this._hass.themes && this._hass.themes.darkMode}|${this._history ? this._histAt : 0}|`;
    if (!dev) return s;
    for (const p of Object.values(dev.probes)) for (const id of Object.values(p)) { const st = this._hass.states[id]; if (st && id !== p.color) s += `${id}=${st.state};`; }
    return s;
  }

  _render() {
    if (!this._config || !this._hass) return;
    const dev = this._device();
    const sig = this._signature(dev) + (dev ? dev.id : 'none');
    if (sig === this._sig) return;
    this._sig = sig;
    const hass = this._hass;
    if (!dev) {
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="empty">${esc(t(hass, 'no_device'))}</div></ha-card>`;
      return;
    }
    const colors = probeOrder(Object.keys(dev.probes));
    const vals = colors.map((c) => ({ c, p: dev.probes[c], v: this._values(dev.probes[c]) }));
    const busy = vals.some(({ v }) => v.on && Number.isFinite(v.target) && !v.reached);
    const done = vals.some(({ v }) => v.on && v.reached);
    const on = vals.some(({ v }) => v.on);
    // Cooking wins: one probe done and one still cooking is "cooking"
    const head = busy ? t(hass, 'busy') : done ? t(hass, 'done') : on ? t(hass, 'on') : t(hass, 'idle');
    const name = this._config.name || dev.name.replace(/^Typhur\s+/i, '').replace(/\s+-\s+\w+$/, '');
    const rows = vals.map(({ c, v }, i) => {
      const color = PROBE_COLORS[i % PROBE_COLORS.length];
      if (!v.on) {
        return `<div class="row">${probeSvg(0, false)}<div class="txt"><b>${esc(probeLabel(hass, c))}</b><span>${esc(t(hass, 'idle'))}</span></div></div>`;
      }
      const pct = Number.isFinite(v.target) && v.target > 0 ? (v.temp / v.target) * 100 : 0;
      const sub = v.reached ? t(hass, 'at_temp') : Number.isFinite(v.target) ? (v.readyAt ? t(hass, 'ready', { t: hm(v.readyAt) }) : t(hass, 'warming')) : t(hass, 'no_target');
      const oven = Number.isFinite(v.ambient) ? ` · ${t(hass, 'oven', { v: `${num(hass, v.ambient)}°` })}` : '';
      return `<div class="row">${probeSvg(pct, v.reached, color)}<div class="txt"><b><i class="dot" style="display:inline-block;background:${color};margin-right:6px"></i>${esc(probeLabel(hass, c))}</b><span>${esc(sub + oven)}</span></div>
        <div class="val">${num(hass, v.temp, 1)}°${Number.isFinite(v.target) ? `<small> / ${num(hass, v.target)}°</small>` : ''}</div></div>`;
    }).join('');
    const graph = this._config.show_graph !== false ? `<div class="graph">${this._graph(dev, colors)}</div>` : '';
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="hero${busy ? ' busy' : done ? ' done' : ''}">${MEAT_SVG}<div><div class="name">${esc(name)}</div><div class="state">${esc(head)}</div></div></div>
      ${rows || `<div class="empty">${esc(t(hass, 'idle'))}</div>`}${graph}</ha-card>`;
    if (this._config.show_graph !== false && Date.now() - this._histAt > 60000) this._fetchHistory(dev, colors);
  }

  async _fetchHistory(dev, colors) {
    this._histAt = Date.now();
    const hours = Number(this._config.hours) || 1;
    const ids = colors.flatMap((c) => [dev.probes[c].temperature, dev.probes[c].target]).filter(Boolean);
    if (!ids.length) return;
    try {
      const res = await this._hass.callWS({
        type: 'history/history_during_period',
        start_time: new Date(Date.now() - hours * 3600000).toISOString(),
        entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false,
      });
      this._history = res || {};
    } catch (err) {
      console.warn('[typhur-card] history', err);
      this._history = {};
    }
    this._sig = '';
    this._render();
  }

  // Temperature per probe over the last hours; the target as a dashed line
  _graph(dev, colors) {
    const hass = this._hass;
    const hours = Number(this._config.hours) || 1;
    const h = this._history;
    const now = Date.now();
    const from = now - hours * 3600000;
    const series = (id) => ((h && h[id]) || []).map((x) => ({ t: (x.lu || x.lc || 0) * 1000, v: Number(x.s) })).filter((x) => Number.isFinite(x.v) && x.t);
    const lines = colors.map((c, i) => ({ c, color: PROBE_COLORS[i % PROBE_COLORS.length], temp: series(dev.probes[c].temperature), target: series(dev.probes[c].target) }));
    const all = lines.flatMap((l) => [...l.temp, ...l.target].map((x) => x.v));
    // the current value also counts, so the line runs to now
    for (const l of lines) { const v = this._values(dev.probes[l.c]); if (v.on) { l.temp.push({ t: now, v: v.temp }); all.push(v.temp); } if (Number.isFinite(v.target)) { l.target.push({ t: now, v: v.target }); all.push(v.target); } }
    const W = 320; const H = 120; const L = 26; const R = 4; const T = 6; const B = 18;
    const caption = `${t(hass, 'last', { h: `${num(hass, hours)} ${hours === 1 ? t(hass, 'hour') : t(hass, 'hours')}` })}`;
    if (!all.length) return `<div class="cap">${esc(caption)}</div><div class="empty">${h === null ? '…' : '–'}</div>`;
    // Round steps: 5, 10, 20 or 50 degrees, about 4 lines
    const span = Math.max(10, Math.max(...all) - Math.min(...all));
    const step = [5, 10, 20, 50].find((st) => span / st <= 4) || 100;
    const lo = Math.floor(Math.min(...all) / step) * step;
    let hi = Math.ceil(Math.max(...all) / step) * step;
    if (hi - lo < 2 * step) hi = lo + 2 * step;
    const x = (tm) => L + ((Math.max(from, tm) - from) / (now - from)) * (W - L - R);
    const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const path = (pts) => {
      const p = pts.filter((q) => q.t >= from - 3600000).sort((a, b) => a.t - b.t);
      if (!p.length) return '';
      // step line: a temperature stays until the next reading
      let d = `M${x(p[0].t).toFixed(1)},${y(p[0].v).toFixed(1)}`;
      for (let i = 1; i < p.length; i++) d += ` L${x(p[i].t).toFixed(1)},${y(p[i - 1].v).toFixed(1)} L${x(p[i].t).toFixed(1)},${y(p[i].v).toFixed(1)}`;
      return d;
    };
    const steps = Math.round((hi - lo) / step);
    const grid = [...Array(steps + 1).keys()].map((i) => {
      const v = lo + step * i;
      return `<line x1="${L}" y1="${y(v)}" x2="${W - R}" y2="${y(v)}" class="grid"/><text x="${L - 4}" y="${y(v) + 3}" text-anchor="end" class="lbl">${num(hass, v)}°</text>`;
    }).join('');
    const xl = [0, 0.5, 1].map((f) => { const tm = from + f * (now - from); return `<text x="${x(tm)}" y="${H - 4}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}" class="lbl">${hm(new Date(tm))}</text>`; }).join('');
    const svgLines = lines.map((l) => `${l.target.length ? `<path d="${path(l.target)}" class="tgt" stroke="${l.color}"/>` : ''}${l.temp.length ? `<path d="${path(l.temp)}" class="ln" stroke="${l.color}"/>` : ''}`).join('');
    return `<div class="cap">${esc(caption)} · <span style="border-bottom:1.5px dashed currentColor">${esc(t(hass, 'target'))}</span></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(caption)}">${grid}${svgLines}${xl}</svg>`;
  }
}

class TyphurCardEditor extends HTMLElement {
  setConfig(config) { this._config = { ...config }; this._render(); }

  set hass(hass) { this._hass = hass; this._render(); }

  _schema() {
    const label = { device_id: 'e_device', name: 'e_name', show_graph: 'e_graph', hours: 'e_hours' };
    return [
      { name: 'device_id', selector: { device: { integration: 'typhur' } } },
      { name: 'name', selector: { text: {} } },
      { name: 'show_graph', selector: { boolean: {} } },
      { name: 'hours', selector: { number: { min: 0.5, max: 24, step: 0.5, mode: 'box' } } },
    ].map((s) => ({ ...s, _l: t(this._hass, label[s.name]) }));
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      this._form.computeLabel = (s) => s._l || s.name;
      this._form.addEventListener('value-changed', (e) => {
        const value = { ...e.detail.value };
        for (const k of Object.keys(value)) if (value[k] === '' || value[k] === undefined) delete value[k];
        this._config = { type: this._config.type || 'custom:typhur-card', ...value };
        this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.data = { show_graph: true, hours: 1, ...this._config };
  }
}

if (!customElements.get('typhur-card')) customElements.define('typhur-card', TyphurCard);
if (!customElements.get('typhur-card-editor')) customElements.define('typhur-card-editor', TyphurCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'typhur-card')) {
  window.customCards.push({
    type: 'typhur-card',
    name: 'Typhur Card',
    description: 'Typhur Sync meat thermometer: probes, target, ready time and a graph',
    preview: true,
    documentationURL: 'https://github.com/cyrilknops/typhur-card',
  });
}
console.info(`%c TYPHUR-CARD %c ${CARD_VERSION} `, 'background:#B9875A;color:#fff;font-weight:700', 'background:#2E3338;color:#fff');
