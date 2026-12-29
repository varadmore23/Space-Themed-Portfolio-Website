import { content } from '../../content';
import { aboard, boarding, isStill, moving } from '../../shared/store';
import { SampleTag } from '../kit';
import { SECTIONS } from '../nav';

/** Without the live cabin no names hang over the desk, so the sections are listed here. */
const Ways = () => (isStill.value ? <nav class="hero-links" aria-label="Main">{SECTIONS.map((s) => <a key={s.key} class="link" href={s.href}>{s.label}</a>)}</nav> : null);

export function Home() {
  const { identity: me } = content;
  if (!aboard.value) {
    const board = () => { if (isStill.value) aboard.value = true; else boarding.value++; };
    return (
      <main id="view" class={`hero outside${moving.value ? ' away' : ''}`}>
        <div class="hero-id">
          <h1 data-view-heading tabIndex={-1}>{me.name}</h1>
          {me.role && <p class="hero-role">{me.role}{me.sample && <> <SampleTag /></>}</p>}
          {me.line && <p class="hero-line">{me.line}</p>}
        </div>
        <div class="hero-go hero-board">
          <button type="button" class="btn solid" onClick={board}>Come aboard</button>
        </div>
        <Ways />
      </main>
    );
  }
  return (
    <main id="view" class="hero">
      <div class="hero-id">
        <h1 data-view-heading tabIndex={-1}>{me.name}</h1>
        {me.role && <p class="hero-role">{me.role}{me.sample && <> <SampleTag /></>}</p>}
        {me.line && <p class="hero-line">{me.line}</p>}
        <Ways />
      </div>
    </main>
  );
}
