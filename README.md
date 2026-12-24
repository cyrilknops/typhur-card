# Typhur Card

A Home Assistant dashboard card for **Typhur Sync** meat thermometers (Sync Dual, Sync Quad, Sync One …).
It needs the [Typhur integration](https://github.com/cyrilknops/typhur).

- A drawing that shows when it cooks or is done
- Per probe: a probe that fills up to the target, temperature / target, "ready at", oven temperature
- A graph of the last hour per probe, with the target as a dashed line
- Visual editor (pick the thermometer, no YAML)
- Dutch and English (follows the Home Assistant language), light and dark theme

## Install

**Marketplace / HACS:** add `https://github.com/cyrilknops/typhur-card` as a custom repository, type **Dashboard**, and install *Typhur Card*.

**By hand:** copy `typhur-card.js` to `config/www/`, then add it as a dashboard resource
(*Settings → Dashboards → ⋮ → Resources*): URL `/local/typhur-card.js`, type *JavaScript module*.

## Use

Add a card in the dashboard editor and search for **Typhur Card**, or in YAML:

```yaml
type: custom:typhur-card
device_id: 1a2b3c…     # optional: the first Typhur thermometer when left out
name: Barbecue          # optional
show_graph: true        # optional, default true
hours: 1                # optional, hours in the graph, default 1
```

## How it finds the data

It takes the entities of the `typhur` integration of the chosen device. Each probe entity has the attribute `probe`
(`dark`, `bright`, `probe1` …), so the card does not depend on entity ids or on the language.

## Licence

MIT
