// Runs one launch without any pictures and compares it with the real car.
import { createSimulation, MPH } from '../src/physics.js';
import { TESTS } from '../src/facts.js';

const sim = createSimulation();
sim.launch();
while (sim.car.state !== 'finished') sim.advance(0.01);

console.log('Test           Ours     Real     Difference');
for (const test of TESTS) {
  const { time, speed } = sim.car.results[test.id];
  const gap = time - test.real;
  const extra = test.realMph ? `   finishing at ${(speed / MPH).toFixed(1)} mph (real ${test.realMph})` : '';
  console.log(`${test.label.padEnd(14)} ${time.toFixed(2).padStart(5)} s  ${test.real.toFixed(1).padStart(4)} s  ${(gap >= 0 ? '+' : '') + gap.toFixed(2)} s  ${test.tuned ? 'tuned to match' : 'predicted'}${extra}`);
}
