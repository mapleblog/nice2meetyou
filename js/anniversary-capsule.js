(function () {
  'use strict';

  const envelopeEl = document.getElementById('ann-envelope');
  if (!envelopeEl) return;

  envelopeEl.addEventListener('click', function () {
    envelopeEl.classList.toggle('open');
  });

  // Countdown to next May 5 anniversary
  function updateCountdown() {
    const now  = new Date();
    let next = new Date(now.getFullYear(), 4, 5); // May = month 4
    if (now >= next) next = new Date(now.getFullYear() + 1, 4, 5);

    const diff = next - now;
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000)  / 60000);
    const s = Math.floor((diff % 60000)    / 1000);

    const dEl = document.getElementById('ann-cd-d');
    const hEl = document.getElementById('ann-cd-h');
    const mEl = document.getElementById('ann-cd-m');
    const sEl = document.getElementById('ann-cd-s');

    if (dEl) dEl.textContent = String(d).padStart(2, '0');
    if (hEl) hEl.textContent = String(h).padStart(2, '0');
    if (mEl) mEl.textContent = String(m).padStart(2, '0');
    if (sEl) sEl.textContent = String(s).padStart(2, '0');
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);
}());
