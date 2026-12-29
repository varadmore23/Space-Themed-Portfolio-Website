import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ProjectImage } from '../../shared/contract';
import { content } from '../../content';
import { projectFocus, sceneStatus, skillId } from '../../shared/store';
import { Crumbs, Dots, Panel, Picture, SampleTag } from '../kit';
import { grow, openingBox, rememberSource } from '../flip';
import { projectBySlug } from '../nav';
import { MissingPage } from './Missing';

export function ProjectsPage() {
  const { projects, skills } = content;
  const preview = useRef<HTMLDivElement>(null);
  const [said, say] = useState('');
  useEffect(() => { if (!projectBySlug(projectFocus.value)) projectFocus.value = projects[0].slug; }, []);

  const at = Math.max(0, projects.findIndex((p) => p.slug === projectFocus.value));
  const now = projects[at];
  const skill = skills.find((s) => s.id === skillId.value);
  const turn = (by: number) => {
    const next = projects[(at + by + projects.length) % projects.length];
    projectFocus.value = next.slug;
    say(`${next.title} is in the viewer`);
  };
  // the finder's own viewer shows the picture when the live cabin is running
  const live = sceneStatus.value === 'ready';

  return (
    <Panel title="Projects" class="projects" dots={<Dots n={projects.length} of="projects" />}>
      {!live && (
        <div class="finder-preview" ref={preview}>
          <Picture key={now.slug} src={now.image.src} alt={now.image.alt} eager />
        </div>
      )}
      <ul class="project-list">
        {projects.map((p) => {
          const focus = () => (projectFocus.value = p.slug);
          return (
            <li key={p.slug} class={p.slug === now.slug ? 'is-current' : ''}>
              <a href={`/projects/${p.slug}`} onPointerEnter={focus} onFocus={focus}
                onClick={() => { if (p.slug === now.slug) rememberSource(preview.current?.querySelector('img')); }}>
                <span class="project-name">{p.title}</span>
                <span class="project-year">{p.year}</span>
                <span class="project-sum">{p.summary}</span>
              </a>
              {(p.sample || skill?.projects.includes(p.slug)) && (
                <p class="project-marks">
                  {skill?.projects.includes(p.slug) && <span class="lit">Uses {skill.name}</span>}
                  <SampleTag when={p.sample} />
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div class="turn">
        {projects.length > 1 && (
          <div class="joined" role="group" aria-label="Turn the star finder">
            <button type="button" class="btn" onClick={() => turn(-1)}>Previous</button>
            <button type="button" class="btn" onClick={() => turn(1)}>Next</button>
          </div>
        )}
        <a class="btn solid" href={`/projects/${now.slug}`} data-focus-key="open-current"
          onClick={() => rememberSource(preview.current?.querySelector('img'))}>Open {now.title}</a>
        {skill && <button type="button" class="btn" onClick={() => (skillId.value = null)}>Clear {skill.name} marks</button>}
        <p class="sr-only" role="status">{said}</p>
      </div>
    </Panel>
  );
}

function Figure({ image, eager }: { image: ProjectImage; eager?: boolean }) {
  return (
    <figure>
      <Picture src={image.src} alt={image.alt} eager={eager} />
      {image.caption && <figcaption>{image.caption}</figcaption>}
    </figure>
  );
}

export function CaseStudy({ slug }: { slug: string }) {
  const p = projectBySlug(slug);
  const hero = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!p) return;
    const from = openingBox();                       // read the viewer before the finder turns or the camera moves
    projectFocus.value = p.slug;
    const img = hero.current?.querySelector('img');
    if (from && img) return grow(img, from);
  }, []);
  if (!p) return <MissingPage path={`/projects/${slug}`} project />;

  const list = content.projects;
  const i = list.indexOf(p), n = list.length, near = (by: number) => { const q = list[(i + by + n) % n]; return { href: `/projects/${q.slug}`, title: q.title }; };
  return (
    <Panel title={p.title} long sample={p.sample} class="case" dots={<Dots n={n} at={i} of="projects" />}
      crumbs={<Crumbs all={{ href: '/projects', label: 'All projects' }} prev={near(-1)} next={near(1)} />}>
      <header class="case-head">
        <p class="case-sum">{p.summary}</p>
        <dl class="facts">
          <div><dt>Role</dt><dd>{p.role}</dd></div>
          <div><dt>Year</dt><dd>{p.year}</dd></div>
          {p.team && <div><dt>Team</dt><dd>{p.team}</dd></div>}
        </dl>
      </header>
      <section class="case-part case-problem"><h2>Problem</h2><p>{p.problem}</p></section>
      {(p.liveUrl || p.sourceUrl) && (
        <p class="case-links">
          {p.liveUrl && <a class="btn solid" href={p.liveUrl} target="_blank" rel="noopener noreferrer">Open the live site ↗</a>}
          {p.sourceUrl && <a class="btn" href={p.sourceUrl} target="_blank" rel="noopener noreferrer">View the source ↗</a>}
        </p>
      )}
      <figure class="case-hero" ref={hero}>
        <Picture src={p.image.src} alt={p.image.alt} eager />
        {p.image.caption && <figcaption>{p.image.caption}</figcaption>}
      </figure>
      {p.stack.length > 0 && <section class="case-part"><h2>Made with</h2><p>{p.stack.join(', ')}</p></section>}
      {p.decisions.length > 0 && (
        <section class="case-part"><h2>Decisions</h2>
          <div class="decisions">{p.decisions.map((d) => <div key={d.title}><h3>{d.title}</h3><p>{d.body}</p></div>)}</div>
        </section>
      )}
      {!!p.gallery?.length && <section class="case-gallery" aria-label="Gallery">{p.gallery.map((g) => <Figure key={g.src} image={g} />)}</section>}
      {p.outcome && <section class="case-part"><h2>Outcome</h2><p>{p.outcome}</p></section>}
    </Panel>
  );
}
