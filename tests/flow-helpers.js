// Dev-only helpers for testing the DMC → Academic Records flow in the browser (with tests/mock-app.html).
//   const f = await import('/tests/flow-helpers.js'); await f.scanAndSave('real-ssc-1.jpg', 'private');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 45000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await wait(300); } return null; };
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));

export async function scan(name, folder = 'dmc') {
  const blob = await fetch(`/tests/fixtures/${folder}/${name}`).then((r) => r.blob());
  const input = document.querySelector('input[type=file]:not([capture])');
  const dt = new DataTransfer(); dt.items.add(new File([blob], name, { type: 'image/jpeg' })); input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => btn(/Scan this DMC/)); btn(/Scan this DMC/).click();
  await until(() => document.querySelector('.review') || document.querySelector('.scanner .infobox-error'));
  return [...document.querySelectorAll('.review-table tbody tr')].map((tr) => `${tr.className.replace('rv-', '')} ${[...tr.querySelectorAll('input')].map((i) => i.value).join('/')}`);
}

/** Ticks the confirmation and presses Save. answer: what to click if the "Replace?" dialog opens. */
export async function confirmAndSave(answer = 'Replace marks') {
  document.querySelector('.confirm-box input').click(); await wait(150);
  const b = btn(/Save to my/); if (!b || b.disabled) return { error: 'save button disabled', label: b?.textContent };
  b.click();
  const dialog = await until(() => btn(/Replace marks/) || document.querySelector('.scan-result'), 8000);
  let asked = false;
  if (btn(/Replace marks/)) { asked = true; btn(answer === 'Replace marks' ? /Replace marks/ : /^Cancel$/).click(); }
  await until(() => document.querySelector('.scan-result') || (asked && answer !== 'Replace marks'), 8000);
  await wait(400);
  return { asked, banner: document.querySelector('.scan-result')?.innerText.replace(/\s+/g, ' ') || null };
}

export const saved = () => (window.__mockDb?.academic_records || [])[0] || null;
export function form() {
  const rows = [...document.querySelectorAll('#marks-form ~ .card table tbody tr, .card.flat table tbody tr')]
    .map((tr) => { const ins = tr.querySelectorAll('input'); return ins.length ? `${tr.cells[0].innerText.split('\n')[0]} ${ins[0].value}/${ins[1].value}` : tr.innerText.replace(/\s+/g, ' ').trim(); })
    .filter((x) => x && !/subjects$/i.test(x));
  return { rows, level: document.querySelector('.row-wrap .chip.selected')?.textContent, state: document.querySelector('.save-state')?.textContent, pct: document.querySelector('.match')?.textContent };
}
