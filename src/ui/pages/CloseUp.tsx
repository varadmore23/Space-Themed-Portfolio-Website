import { TRAY, deskHover, sceneStatus, trayPlay, type TrayId } from '../../shared/store';

const NAMES: Record<TrayId, string> = { cradle: 'Planet cradle', gyro: 'Gyroscope', well: 'Gravity well' };
/**
 * The tray seen from close by, with no page beside it. Names appear while something is pointed at or has the
 * keyboard's focus. They are real buttons, so everything here also works without a mouse.
 */
export function CloseUp() {
  const ready = sceneStatus.value === 'ready';
  return (
    <main id="view" class="close-up">
      <h1 class="sr-only" data-view-heading tabIndex={-1}>On the desk</h1>
      {ready && TRAY.map((id) => <button key={id} id={`desk-${id}`} type="button" class="desk-name" data-lit={deskHover.value === id || undefined} onClick={() => { trayPlay.value = { id, n: (trayPlay.peek()?.n ?? 0) + 1 }; }}>{NAMES[id]}</button>)}
      {!ready && sceneStatus.value !== 'loading' && <p class="close-note">This corner of the desk only moves in the live cabin. You can turn it on in the menu.</p>}
    </main>
  );
}
