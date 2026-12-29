import { useEffect, useRef } from 'preact/hooks';
import { content } from '../../content';
import { badgeFlipped, drawerOpen, reducedMotion, sceneStatus, skillId } from '../../shared/store';
import { Panel, SampleTag } from '../kit';
import { has, projectBySlug } from '../nav';

export function AboutPage() {
  const { identity: me, skills, projects } = content;
  const live = sceneStatus.value === 'ready';
  const picked = skills.find((s) => s.id === skillId.value);
  // the drawer stands open for as long as this page does, so there is no button for it
  useEffect(() => { drawerOpen.value = true; return () => { drawerOpen.value = false; badgeFlipped.value = false; }; }, []);
  const pick = (id: string) => {
    skillId.value = skillId.value === id ? null : id;
  };
  const used = (picked?.projects ?? []).map((s) => projectBySlug(s)!);
  // the answer sits under the buttons; bring it above the thumb bar when it is not on screen yet
  const note = useRef<HTMLDivElement>(null);
  const shown = useRef(picked?.id);
  useEffect(() => {
    if (picked && picked.id !== shown.current) note.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion.value ? 'auto' : 'smooth' });
    shown.current = picked?.id;
  }, [picked?.id]);
  return (
    <Panel title="About" sample={me.sample} class="about">
      {me.bio.length > 0 && <div class="bio">{me.bio.map((b) => <p key={b}>{b}</p>)}</div>}
      <div class="about-actions">
        {has.resume && <a class="btn solid" href="/resume">Read the résumé</a>}
        {live && <button type="button" class="btn" aria-pressed={badgeFlipped.value} onClick={() => (badgeFlipped.value = !badgeFlipped.value)}>Flip badge</button>}
      </div>
      {skills.length > 0 && (
        <section class="skills" aria-labelledby="skills-title">
          <div class="skills-head">
            <h2 id="skills-title">Skills</h2>
          </div>
          <p class="quiet">Choose one to see where it was used.</p>
          <ul class="skill-set">
            {skills.map((s) => <li key={s.id}><button type="button" id={`skill-${s.id}`} class="btn" aria-pressed={s.id === picked?.id} onClick={() => pick(s.id)}>{s.name}</button></li>)}
          </ul>
          <div class="skill-note" role="status" ref={note}>
            {picked && <p><strong>{picked.name}.</strong> {picked.note} {used.length > 0 && <>Used in {used.map((p, i) => <span key={p.slug}>{i > 0 && (i === used.length - 1 ? ' and ' : ', ')}<a href={`/projects/${p.slug}`}>{p.title}</a></span>)}. </>}<SampleTag when={picked.sample} /></p>}
            {picked && used.length > 0 && <a class="link" href="/projects">See them on the star finder</a>}
          </div>
          {projects.length > 0 && (
            <table class="skill-table">
              <caption class="sr-only">Skills by project</caption>
              <tbody>
                {projects.map((p) => {
                  const used = skills.filter((s) => s.projects.includes(p.slug));
                  if (!used.length) return null;
                  return (
                    <tr key={p.slug} class={picked?.projects.includes(p.slug) ? 'is-lit' : ''}>
                      <th scope="row"><a class="link" href={`/projects/${p.slug}`}>{p.title}</a></th>
                      <td>{used.map((s, i) => <span key={s.id}>{i > 0 && ', '}<span class={s.id === picked?.id ? 'picked' : ''}>{s.name}</span></span>)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}
    </Panel>
  );
}
