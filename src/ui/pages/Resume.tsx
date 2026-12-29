import { useEffect, useState } from 'preact/hooks';
import type { LogTab } from '../../shared/contract';
import { content } from '../../content';
import { Panel, SampleTag } from '../kit';
import { Dates } from './Log';
import { projectBySlug } from '../nav';

/** True only when the server really has a PDF at this path. A dev server answers unknown paths with the page itself. */
function usePdf(path?: string) {
  const [ok, set] = useState(false);
  useEffect(() => {
    if (!path || !path.startsWith('/')) return;
    let on = true;
    fetch(path, { method: 'HEAD' })
      .then((r) => { if (on) set(r.ok && /pdf/i.test(r.headers.get('content-type') ?? '')); })
      .catch(() => {});
    return () => { on = false; };
  }, [path]);
  return ok;
}

function Entries({ tab, title }: { tab: LogTab; title: string }) {
  const list = content.log.filter((e) => e.tab === tab);
  if (!list.length) return null;
  return (
    <section class="cv-part"><h2>{title}</h2>
      {list.map((e) => (
        <div class="cv-row" key={e.id}>
          <p class="cv-date"><Dates entry={e} /></p>
          <div>
            <h3>{e.title}</h3>
            <p>{e.org} <SampleTag when={e.sample} /></p>
            {e.detail && <p class="quiet">{e.detail}</p>}
          </div>
        </div>
      ))}
    </section>
  );
}

export function ResumePage() {
  const { identity: me, links, projects, skills } = content;
  const pdf = usePdf(me.resumePdf);
  const real = links.filter((l) => !l.sample);
  return (
    <Panel title="Résumé" long class="cv">
      <div class="cv-actions">
        {pdf && <a class="btn solid" href={me.resumePdf} download>Download PDF</a>}
        <button type="button" class="btn" onClick={() => print()}>Print</button>
      </div>
      <header class="cv-head">
        <p class="cv-role"><strong>{me.name}</strong>{me.role && <>, {me.role.charAt(0).toLowerCase() + me.role.slice(1)}</>} <SampleTag when={me.sample} /></p>
        <ul class="cv-contact">
          {me.email && <li>{me.sample ? me.email : <a class="link" href={`mailto:${me.email}`}>{me.email}</a>}</li>}
          {me.location && <li>{me.location}</li>}
          {real.map((l) => <li key={l.url}><a class="link" href={l.url} target="_blank" rel="noopener noreferrer">{l.label} ↗</a></li>)}
        </ul>
        {me.line && <p class="cv-line">{me.line}</p>}
      </header>
      <Entries tab="roles" title="Experience" />
      {projects.length > 0 && (
        <section class="cv-part"><h2>Selected projects</h2>
          {projects.map((p) => (
            <div class="cv-row" key={p.slug}>
              <p class="cv-date">{p.year}</p>
              <div><h3><a class="link" href={`/projects/${p.slug}`}>{p.title}</a></h3><p>{p.summary}</p><p class="quiet">{p.role}. {p.stack.join(', ')}. <SampleTag when={p.sample} /></p></div>
            </div>
          ))}
        </section>
      )}
      <Entries tab="education" title="Education" />
      {skills.length > 0 && (
        <section class="cv-part"><h2>Skills</h2>
          <ul class="cv-skills">{skills.map((s) => (
            <li key={s.id}><strong>{s.name}</strong>{s.projects.length > 0 && <span class="quiet"> {s.projects.map((x) => projectBySlug(x)!.title).join(', ')}</span>}</li>
          ))}</ul>
        </section>
      )}
      <Entries tab="awards" title="Awards" />
      <Entries tab="certifications" title="Certifications" />
    </Panel>
  );
}
