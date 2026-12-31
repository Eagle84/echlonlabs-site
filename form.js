const form = document.querySelector('.form'), say = form.querySelector('.say'), button = form.querySelector('button');
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (button.disabled) return;
  const label = button.textContent, data = Object.fromEntries(new FormData(form));
  button.disabled = true; button.textContent = 'Sending'; say.textContent = '';
  try {
    const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(data), signal: AbortSignal.timeout(20000) });
    const answer = await res.json();
    if (!res.ok) throw Object.assign(new Error(answer.error), { told: true });
    const h = document.createElement('h3'), p = document.createElement('p');
    h.textContent = 'We have it.'; h.tabIndex = -1;
    p.textContent = 'Thank you, ' + data.name + '. We will write to ' + data.email + ' to set up your trial.';
    form.replaceChildren(h, p); h.focus();
  } catch (err) {
    const a = document.createElement('a');
    a.href = 'mailto:hello@echlonlabs.com?subject=Free%20trial&body=' + encodeURIComponent('Name: ' + data.name + '\nEmail: ' + data.email + '\nCompany: ' + data.company + '\n\nThe job:\n' + data.job.slice(0, 1500));
    a.textContent = 'send it by email';
    say.replaceChildren((err.told && err.message || 'That did not reach us.') + ' Your details are still here. You can try again or ', a, '.');
    button.disabled = false; button.textContent = label;
  }
});
