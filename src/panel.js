// The launch button, the speed, the timer and the comparison with the real car.
import { TESTS } from './facts.js';
import { MPH } from './physics.js';

const $ = (id) => document.getElementById(id);
const signed = (n) => (Math.abs(n) < 0.005 ? '0.00' : `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`);

export function createPanel(onLaunch) {
  const rows = {};
  for (const test of TESTS) {
    const row = document.createElement('tr');
    row.innerHTML = '<th scope="row"></th><td class="ours">–</td><td class="real"></td><td class="gap"></td>';
    const [label, ours, real, gap] = row.children;
    label.textContent = test.label;
    const note = document.createElement('small');
    note.textContent = test.tuned ? 'tuned to match' : 'predicted';
    label.append(note);
    real.textContent = test.real.toFixed(1);
    if (test.realMph) real.append(Object.assign(document.createElement('small'), { textContent: `${test.realMph} mph` }));
    $('results').append(row);
    rows[test.id] = { row, ours, gap };
  }

  const button = $('launch');
  button.addEventListener('click', onLaunch);
  let shown = '';

  return {
    show(car) {
      $('speed').textContent = Math.round(car.speed * 3.6);
      $('mph').textContent = `${Math.round(car.speed / MPH)} mph`;
      $('time').textContent = car.time.toFixed(2);
      for (const test of TESTS) {
        const result = car.results[test.id], { row, ours, gap } = rows[test.id];
        if (!result === !row.classList.contains('done')) continue;
        row.classList.toggle('done', !!result);
        ours.textContent = result ? result.time.toFixed(2) : '–';
        gap.textContent = result ? signed(result.time - test.real) : '';
        if (result && test.realMph) ours.append(Object.assign(document.createElement('small'), { textContent: `${(result.speed / MPH).toFixed(1)} mph` }));
      }
      if (car.state === shown) return;
      shown = car.state;
      document.body.dataset.state = shown;
      button.textContent = shown === 'finished' ? 'Launch again' : 'Launch';
      button.disabled = shown === 'running' || shown === 'stopping';
      if (shown === 'stopping') {
        const r = car.results;
        $('said').textContent = `0 to 60 mph in ${r['60'].time.toFixed(2)} seconds. Quarter mile in ${r.quarter.time.toFixed(2)} seconds.`;
      }
    },
  };
}
