import { content } from '../../content';
import { Panel } from '../kit';
import { has } from '../nav';

export function MissingPage({ path, project }: { path: string; project?: boolean }) {
  return (
    <Panel title={project ? 'Project not found' : 'Page not found'} class="missing">
      <p>Nothing here is kept at <span class="path">{path}</span>. The address may have changed or been mistyped.</p>
      {has.projects && (
        <section><h2>Projects</h2>
          <ul class="missing-list">{content.projects.map((p) => <li key={p.slug}><a class="link" href={`/projects/${p.slug}`}>{p.title}</a></li>)}</ul>
        </section>
      )}
      <p><a class="btn solid" href="/">Back to cabin</a></p>
    </Panel>
  );
}
