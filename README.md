# War Atlas

A realistic 3D Earth where you click a country to see its published military strength, then a second one to run a simulated war and see its human cost.

- **Live:** war news, conflicts, soldier counts and population data load on every visit (Wikipedia, World Bank, GDELT). A saved copy refreshes every six hours.
- **Yearly:** tanks, jets, submarines, spending and warheads (GlobalFirepower, SIPRI, FAS), because that is how often they are published.
- **Simulation, not prediction:** 800 random runs per war, with allies, odds, duration and effects on people. Code: `js/sim.js`, tests: `npm test`.

Run it: `python3 -m http.server`, then open http://localhost:8000. No build step.

Text from Wikipedia is CC BY-SA. Every photo links to its author and licence. Earth images: NASA. Borders: Natural Earth.
