/**
 * Class-change service panel: how many cabins run at each service pattern,
 * how long a round trip takes on each line, and how many seats that puts
 * through the network in one passing period. Switching the pattern is
 * reported to the caller, which re-spaces the cabins on the map.
 */
import { element, statItems } from './dom.js';
import { OPERATIONS, SERVICE_PATTERNS, networkService } from './network.js';

const number = (value) => Math.round(value).toLocaleString('en-US');
const kilometres = (meters) => `${(meters / 1000).toFixed(1)} km`;
const minutes = (seconds) => `${(seconds / 60).toFixed(0)} min`;

/**
 * @param {HTMLElement} root The panel section
 * @param {{lines: Array, headwaySeconds: number}} network
 * @param {{onPatternChange?: (pattern: {id: string, headwaySeconds: number}) => void}} [options]
 */
export function createServicePanel(root, network, { onPatternChange } = {}) {
  const stats = root.querySelector('[data-service-stats]');
  const rows = root.querySelector('[data-service-lines]');
  const note = root.querySelector('[data-service-note]');
  const lineNames = new Map(network.lines.map((line) => [line.id, line.name]));

  root.addEventListener('change', (event) => {
    const pattern = SERVICE_PATTERNS[event.target.value];
    if (event.target.name !== 'service-pattern' || !pattern) return;
    onPatternChange?.(pattern);
    render();
  });

  function render() {
    const service = networkService(network);
    const isPeak = service.headwaySeconds === OPERATIONS.peakHeadwaySeconds;
    const onCable = service.lines.reduce((sum, line) => sum + line.cabinsOnCable, 0);
    const busiest = Math.max(...service.lines.map((line) => line.cabins));

    stats.replaceChildren(
      ...statItems([
        [
          'Cabins in service',
          number(service.cabins),
          `${number(onCable)} on the cable, ${number(service.cabins - onCable)} gliding through stations`,
        ],
        [
          'Fleet',
          number(service.fleet),
          isPeak
            ? `${number(service.cabinsInReserve)} held back for maintenance`
            : `${number(service.cabinsInReserve)} parked or in maintenance`,
        ],
        [
          'Riders an hour',
          number(service.lines[0]?.capacityPerHour ?? 0),
          'each way, on every line',
        ],
        [
          'Seats per 15-min break',
          number(service.seatsPerPassingPeriod),
          'past each line’s busiest span, both ways',
        ],
      ]),
    );

    rows.replaceChildren(
      ...service.lines.map((line) => {
        const row = element('tr', `service-table__row service-table__row--${line.lineId}`);
        const name = element('th', '', lineNames.get(line.lineId));
        name.scope = 'row';
        const cabins = element('td', 'service-table__cabins');
        const bar = element('span', 'service-table__bar');
        bar.style.inlineSize = `${((line.cabins / busiest) * 100).toFixed(1)}%`;
        bar.setAttribute('aria-hidden', 'true');
        cabins.append(bar, element('span', '', number(line.cabins)));
        row.append(
          name,
          element('td', '', kilometres(line.lengthMeters)),
          element('td', '', minutes(line.roundTripSeconds)),
          cabins,
        );
        return row;
      }),
    );

    note.textContent = isPeak
      ? `A cabin leaves every station in each direction every ${service.headwaySeconds} seconds, ` +
        'so nobody waits longer than that, and the cabins on the map are spaced to match.'
      : `Off-peak, cabins leave every ${service.headwaySeconds} seconds and the rest park in the ` +
        'terminal storage bays, which roughly halves the cabins on the cable.';
  }

  render();
  return {
    /** Re-renders after station moves change the line lengths. */
    refresh: render,
  };
}
