// Dev-only harness: mounts the real DmcScanner outside the signed-in app so the scan → review → confirm
// flow can be tested in a browser. Not part of the app bundle.
// Usage (npm run dev, then in the browser console):
//   const h = await import('/tests/scanner-harness.jsx'); h.mount(); await h.load('11-invalid-cs-110.jpg');
import { createRoot } from 'react-dom/client';
import { UIProvider } from '../src/components/ui';
import DmcScanner from '../src/components/DmcScanner';
import '../src/styles.css';

export function mount() {
  document.body.innerHTML = '<div id="harness" style="max-width:1100px;margin:24px auto;padding:0 16px"></div>';
  window.__applied = null;
  createRoot(document.getElementById('harness')).render(
    <UIProvider>
      <DmcScanner defaultLevel="inter" onApply={(r) => { window.__applied = r; }} onManual={() => { window.__manual = true; }} />
    </UIProvider>,
  );
}

/** Puts a fixture image into the scanner's file input, as if the user picked it. */
export async function load(name) {
  const blob = await fetch(`/tests/fixtures/dmc/${name}`).then((r) => r.blob());
  const file = new File([blob], name, { type: 'image/jpeg' });
  const input = document.querySelector('input[type=file]:not([capture])');
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
