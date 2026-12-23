/* Integer weights and scores keep the crossing exact in ten-thousandths. */
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const input = id('target-weight');
  const presets = document.querySelectorAll('#weighting [data-weight]');
  const format = value => (value / 10000).toFixed(3);
  const y = value => 28 + 350 * (1 - value / 10000);

  function update() {
    const w = Number(input.value);
    const a = 98 * (100 - w) + 40 * w;
    const b = 88 * (100 - w) + 80 * w;
    id('weight-track').setAttribute('transform', 'translate(' + (60 + 5 * w) + ' 0)');
    id('weight-a').setAttribute('cy', y(a));
    id('weight-b').setAttribute('y', y(b) - 5);
    id('weight-value').textContent = w + '%';
    input.setAttribute('aria-valuetext', w + '% on the smaller target and ' + (100 - w) + '% on the larger target');
    for (const button of presets) button.setAttribute('aria-pressed', String(w === Number(button.dataset.weight)));
    const lead = a === b ? 'Equal scores' : (a > b ? 'A' : 'B') + ' leads by ' + format(Math.abs(a - b));
    id('weight-result').textContent = 'Model A ' + format(a) + ' · Model B ' + format(b) + ' · ' + lead;
  }
  for (const button of presets) button.addEventListener('click', () => {
    input.value = button.dataset.weight;
    update();
  });
  input.addEventListener('input', update);
  update();
  id('weight-controls').hidden = false;
})();
