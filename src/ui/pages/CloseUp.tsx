import { TRAY, rockyGreeting, rockyWords, deskHover, sceneStatus, trayPlay, type TrayId } from '../../shared/store';

const NAMES: Record<TrayId, string> = { cradle: 'Planet cradle', gyro: 'Gyroscope', well: 'Gravity well' };
/**
 * The tray seen from close by, with no page beside it. Names appear while something is pointed at or has the
 * keyboard's focus. They are real buttons, so everything here also works without a mouse.
 */
export function CloseUp({ rocky }: { rocky: boolean }) {
  const ready = sceneStatus.value === 'ready';
  return (
    <main id="view" class="close-up">
      <h1 class="sr-only" data-view-heading tabIndex={-1}>{rocky ? 'Rocky' : 'On the desk'}</h1>
      {ready && rocky && (
        <button type="button" class="desk-name rocky-name rocky-replay" aria-label="Replay Amaze! Amaze! Amaze!"
          data-lit={rockyWords.value > 0 || undefined} onClick={() => rockyGreeting.value++}>
          {[1, 2, 3].map(n => (
            <span key={n} aria-hidden="true" class="rocky-word" data-spoken={rockyWords.value >= n || undefined}>
              Amaze<span class="rocky-bang">!</span>
            </span>
          ))}
        </button>
      )}
      {ready && !rocky && TRAY.map((id) => <button key={id} id={`desk-${id}`} type="button" class="desk-name" data-lit={deskHover.value === id || undefined} onClick={() => { trayPlay.value = { id, n: (trayPlay.peek()?.n ?? 0) + 1 }; }}>{NAMES[id]}</button>)}
      {!ready && sceneStatus.value !== 'loading' && <p class="close-note">This corner of the desk only moves in the live cabin. You can turn it on in the menu.</p>}
    </main>
  );
}
