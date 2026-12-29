// Every number about the real car, and where it came from.
const LB = 0.45359237;

export const CAR = {
  name: '2024 Tesla Model 3 Performance',

  // US government (EPA) certification file for this exact car:
  // https://dis.epa.gov/otaqpub/display_file.jsp?docid=60566&flag=1
  mass: 4054 * LB, // kg, empty
  drag: { A: 39.03, B: 0.3014, C: 0.0143 }, // pounds of force, with speed in mph
  ratedPower: 380e3, // watts: 98 kW front motor + 282 kW rear motor

  tyreRadius: 0.336, // metres, from the tyre sizes 235/35R20 and 275/30R20
};

// Assumed, not measured.
export const DRIVER = 82; // kg
export const SPINNING_PARTS = 1.04; // wheels and motors need a little extra push to spin up

// Set so the simulation matches two Edmunds results: 0-30 mph and 0-60 mph.
// Nothing else was used to set them. "npm run check" shows how they do on the rest.
export const TUNED = {
  grip: 1.027, // the most the tyres can push, compared with the car's weight
  power: 363e3, // watts reaching the road
};

// Edmunds, timed from a standstill:
// https://www.edmunds.com/car-news/2024-tesla-model-3-performance-long-term-wrap-up.html
export const TESTS = [
  { id: '30', label: '0–30 mph', mph: 30, real: 1.4, tuned: true },
  { id: '45', label: '0–45 mph', mph: 45, real: 2.2 },
  { id: '60', label: '0–60 mph', mph: 60, real: 3.0, tuned: true },
  { id: '75', label: '0–75 mph', mph: 75, real: 4.2 },
  { id: 'quarter', label: 'Quarter mile', metres: 402.336, real: 11.0, realMph: 123.7 },
];
