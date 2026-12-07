/**
 * Network energy model: what the cable drives use over a year, and how much
 * of it comes back from rooftop solar and from regenerative braking on
 * downhill spans. Pure functions over the network model, no DOM.
 *
 * Every figure is a planning estimate; the assumptions are collected in
 * ENERGY so they can be checked and changed in one place.
 */
import { OPERATIONS, capacityPerHour, platformElevation } from './network.js';

export const ENERGY = Object.freeze({
  /**
   * Drive energy per cabin-kilometre. Doppelmayr quotes about 0.1 kWh per
   * passenger-kilometre for urban gondolas; 0.5 kWh assumes cabins half full.
   */
  driveKwhPerCabinKm: 0.5,
  /** The rope runs at full speed off-peak, so fewer cabins save only part of the power. */
  offPeakPowerShare: 0.7,
  serviceHoursPerDay: 16,
  /** Two semesters of weekday classes. */
  classDaysPerYear: 160,
  /** Hours on a class day run at the class-change interval (8 AM to 6 PM). */
  classChangeHoursPerDay: 10,
  /** PVWatts-style yield for Bloomington, IN, in kWh per installed kWp per year. */
  solarYieldKwhPerKwp: 1139,
  /** Installed solar per square metre of panel. */
  panelKwpPerSquareMeter: 0.2,
  /** Station canopy plus part of the host roof. */
  defaultSolarKwpPerStation: 150,
  /**
   * On a loop, cabins going down pull cabins going up, so only the surplus
   * of downhill riders is braked into the batteries. 30% of capacity assumes
   * a tidal class-change flow (65% one way, 35% the other).
   */
  downhillSurplusShare: 0.3,
});

const GRAVITY = 9.81;
const JOULES_PER_KWH = 3.6e6;

/** Average drive power of the whole network at the class-change interval, in kW. */
export function peakDrivePowerKw(network) {
  const departuresPerHour = 3600 / OPERATIONS.peakHeadwaySeconds;
  return network.lines.reduce(
    (sum, line) =>
      sum + ((2 * line.lengthMeters) / 1000) * departuresPerHour * ENERGY.driveKwhPerCabinKm,
    0,
  );
}

/**
 * Energy braked back into the station batteries in one hour, summed over
 * every span in its downhill direction. With `surplusShare` 1 every downhill
 * cabin is full and every uphill one empty, the most a span can return.
 */
export function regenKwhPerHour(network, headwaySeconds, surplusShare = ENERGY.downhillSurplusShare) {
  const riders = capacityPerHour(headwaySeconds) * surplusShare;
  let dropMeters = 0;
  for (const line of network.lines) {
    for (let i = 1; i < line.stations.length; i += 1) {
      const from = platformElevation(network.stations.get(line.stations[i - 1]));
      const to = platformElevation(network.stations.get(line.stations[i]));
      if (from !== null && to !== null) dropMeters += Math.abs(from - to);
    }
  }
  return (
    (riders * OPERATIONS.riderMassKg * GRAVITY * dropMeters * OPERATIONS.regenEfficiency) /
    JOULES_PER_KWH
  );
}

/** Hours a year at each service pattern. */
export function serviceHoursPerYear() {
  const peak = ENERGY.classDaysPerYear * ENERGY.classChangeHoursPerDay;
  return { peak, offPeak: 365 * ENERGY.serviceHoursPerDay - peak };
}

/**
 * A year's energy balance for a given solar array on every host roof.
 * Solar is assumed to be stored in the station batteries, so a sunny
 * midday covers an evening class change.
 */
export function annualEnergyBalance(network, solarKwpPerStation = ENERGY.defaultSolarKwpPerStation) {
  const hours = serviceHoursPerYear();
  const peakKw = peakDrivePowerKw(network);
  const demandKwh = peakKw * (hours.peak + hours.offPeak * ENERGY.offPeakPowerShare);

  const regenKwh =
    regenKwhPerHour(network, OPERATIONS.peakHeadwaySeconds) * hours.peak +
    regenKwhPerHour(network, OPERATIONS.offPeakHeadwaySeconds) * hours.offPeak;

  const stationCount = network.stations.size;
  const solarKwh = stationCount * solarKwpPerStation * ENERGY.solarYieldKwhPerKwp;
  const gridKwh = Math.max(0, demandKwh - solarKwh - regenKwh);
  const netZeroKwpPerStation = (demandKwh - regenKwh) / (stationCount * ENERGY.solarYieldKwhPerKwp);

  return {
    stationCount,
    peakKw,
    demandKwh,
    solarKwh,
    regenKwh,
    gridKwh,
    coveredShare: Math.min(1, (solarKwh + regenKwh) / demandKwh),
    surplusKwh: Math.max(0, solarKwh + regenKwh - demandKwh),
    solarKwpPerStation,
    panelAreaPerStation: solarKwpPerStation / ENERGY.panelKwpPerSquareMeter,
    netZeroKwpPerStation,
  };
}
