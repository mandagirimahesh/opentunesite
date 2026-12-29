(() => {
  const byId = id => document.getElementById(id);
  const panel = byId('calculator');
  const rate = byId('rate');
  const presets = panel.querySelectorAll('button');
  const number = value => value.toLocaleString('en', { maximumFractionDigits: 3 });
  const amount = mb => mb >= 1000 ? number(mb / 1000) + ' GB' : number(mb) + ' MB';

  function update() {
    const kbps = rate.valueAsNumber;
    const minutes = byId('minutes').valueAsNumber;
    const budget = byId('budget').valueAsNumber * 1000;
    for (const button of presets) {
      button.setAttribute('aria-pressed', String(Number(button.textContent) === kbps));
    }
    const error = byId('error');
    const invalid = Array.from(panel.querySelectorAll('input')).find(input => !input.value || !input.validity.valid);
    byId('estimate').hidden = Boolean(invalid);
    error.hidden = !invalid;
    if (invalid) {
      error.textContent = {
        rate: 'Enter a bitrate from 1 to 50,000 kbps.',
        minutes: 'Enter a whole number from 1 to 1,440 minutes.',
        budget: 'Enter a budget from 0.01 to 10,000 GB.',
      }[invalid.id];
      return;
    }

    const hourly = kbps * 0.45;
    const daily = hourly * minutes / 60;
    const monthly = daily * 30;
    const remaining = Math.round((budget - monthly) * 1000) / 1000;
    byId('monthly').textContent = amount(monthly);
    byId('hourly').textContent = amount(hourly);
    byId('daily').textContent = amount(daily);
    byId('hours').textContent = number(budget / hourly) + ' h';
    byId('bar').style.width = Math.min(100, monthly / budget * 100) + '%';
    byId('balance').textContent = remaining === 0 ? 'Exactly at your budget'
      : amount(Math.abs(remaining)) + (remaining < 0 ? ' over budget' : ' left in your budget');
  }

  for (const button of presets) {
    button.addEventListener('click', () => {
      rate.value = button.textContent;
      update();
    });
  }
  panel.addEventListener('input', update);
  update();
  panel.hidden = false;
})();
