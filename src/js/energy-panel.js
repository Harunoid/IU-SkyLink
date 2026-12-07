/**
 * Network energy panel: a year of drive energy split between rooftop solar,
 * regenerative braking and the grid, with a slider for how much solar each
 * host roof carries and the size at which the network breaks even.
 */
import { element, statItems } from './dom.js';
import { ENERGY, annualEnergyBalance, regenKwhPerHour } from './energy.js';
import { OPERATIONS } from './network.js';

const megawattHours = (kwh) => `${Math.round(kwh / 1000).toLocaleString('en-US')} MWh`;
const percent = (share) => `${Math.round(share * 100)}%`;
const rounded = (value, step) => (Math.round(value / step) * step).toLocaleString('en-US');

/**
 * @param {HTMLElement} root The panel section
 * @param {{stations: Map, lines: Array}} network
 */
export function createEnergyPanel(root, network) {
  const headline = root.querySelector('[data-energy-headline]');
  const bar = root.querySelector('[data-energy-bar]');
  const stats = root.querySelector('[data-energy-stats]');
  const slider = root.querySelector('[data-energy-solar]');
  const output = root.querySelector('[data-energy-output]');
  const note = root.querySelector('[data-energy-note]');

  slider.value = String(ENERGY.defaultSolarKwpPerStation);
  slider.addEventListener('input', render);

  function render() {
    const balance = annualEnergyBalance(network, Number(slider.value));
    const shares = {
      solar: Math.min(1, balance.solarKwh / balance.demandKwh),
      regen: Math.min(1, balance.regenKwh / balance.demandKwh),
    };
    shares.grid = Math.max(0, 1 - shares.solar - shares.regen);

    const share = element('strong', 'energy__share', percent(balance.coveredShare));
    headline.replaceChildren(
      share,
      ' of the network’s yearly drive energy comes from its own roofs and downhill braking.',
    );

    for (const part of bar.querySelectorAll('[data-part]')) {
      part.style.inlineSize = `${(shares[part.dataset.part] * 100).toFixed(2)}%`;
    }
    bar.setAttribute(
      'aria-label',
      `Yearly drive energy: ${percent(shares.solar)} rooftop solar, ` +
        `${percent(shares.regen)} regenerative braking, ${percent(shares.grid)} grid`,
    );

    const regenPeakUpperBound = regenKwhPerHour(network, OPERATIONS.peakHeadwaySeconds, 1);
    stats.replaceChildren(
      ...statItems([
        [
          'Rooftop solar',
          megawattHours(balance.solarKwh),
          `a year from ${balance.stationCount} station roofs`,
          'solar',
        ],
        [
          'Regenerative braking',
          megawattHours(balance.regenKwh),
          `a year; up to ${regenPeakUpperBound.toFixed(0)} kWh in a class-change hour`,
          'regen',
        ],
        [
          'Drive demand',
          megawattHours(balance.demandKwh),
          `a year; ${rounded(balance.peakKw, 10)} kW at class change`,
          'demand',
        ],
        [
          'From the grid',
          megawattHours(balance.gridKwh),
          balance.surplusKwh > 0
            ? `a year; ${megawattHours(balance.surplusKwh)} surplus to export`
            : 'a year',
          'grid',
        ],
      ]),
    );

    output.textContent =
      `${balance.solarKwpPerStation} kWp · ${rounded(balance.panelAreaPerStation, 10)} m²`;
    slider.setAttribute(
      'aria-valuetext',
      `${balance.solarKwpPerStation} kilowatts peak per roof, ` +
        `about ${rounded(balance.panelAreaPerStation, 10)} square metres of panels`,
    );

    const netZeroKwp = Math.ceil(balance.netZeroKwpPerStation / 10) * 10;
    const netZeroArea = rounded(netZeroKwp / ENERGY.panelKwpPerSquareMeter, 10);
    note.textContent =
      balance.coveredShare >= 1
        ? 'At this size the network makes more energy than it uses over a year.'
        : `The network breaks even over a year at about ${netZeroKwp} kWp per roof, ` +
          `roughly ${netZeroArea} m² of panels on each host building.`;
  }

  render();
  return {
    /** Re-renders after station moves change the line lengths. */
    refresh: render,
  };
}
