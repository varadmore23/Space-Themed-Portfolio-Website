import type { LogEntry } from '../../shared/contract';
import { content } from '../../content';
import { navigate } from '../../shared/router';
import { Panel, SampleTag } from '../kit';
import { LOG_TABS, projectBySlug } from '../nav';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function When({ date }: { date: string }) {
  if (date === 'present') return <>present</>;
  const [y, m] = date.split('-');
  return <time dateTime={date}>{m ? `${MONTHS[Number(m) - 1]?.slice(0, 3)} ${y}` : y}</time>;
}
export function Dates({ entry: e }: { entry: LogEntry }) {
  return <span class="dates"><When date={e.start} />{e.end && <> to <When date={e.end} /></>}</span>;
}

export function LogPage({ tab }: { tab?: string }) {
  const active = LOG_TABS.find((t) => t.tab === tab) ?? LOG_TABS[0];
  const onKey = (e: KeyboardEvent) => {
    const i = LOG_TABS.indexOf(active), n = LOG_TABS.length;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = LOG_TABS[(to + n) % n];
    navigate(`/log/${next.tab}`, { replace: true });
    document.getElementById(`tab-${next.tab}`)?.focus();
  };
  return (
    <Panel title="Experience" class="log">
      <div role="tablist" aria-label="Log sections" class="joined tabs" onKeyDown={onKey}>
        {LOG_TABS.map((t) => (
          <a key={t.tab} id={`tab-${t.tab}`} class="btn" role="tab" href={`/log/${t.tab}`} aria-selected={t === active} aria-controls="log-entries" tabIndex={t === active ? 0 : -1}>{t.label}</a>
        ))}
      </div>
      <div role="tabpanel" id="log-entries" aria-labelledby={`tab-${active.tab}`} class="entries">
        {content.log.filter((e) => e.tab === active.tab).map((e) => (
          <article key={e.id} class="entry">
            <p class="entry-date"><Dates entry={e} /></p>
            <div>
              <h2>{e.title}</h2>
              <p class="entry-org">{e.org} <SampleTag when={e.sample} /></p>
              {e.detail && <p class="entry-detail">{e.detail}</p>}
              {!!e.projects?.length && (
                <p class="entry-work">Led to {e.projects.map((s, i) => <>{i > 0 && (i === e.projects!.length - 1 ? ' and ' : ', ')}<a key={s} href={`/projects/${s}`}>{projectBySlug(s)!.title}</a></>)}</p>
              )}
              {e.url && <p class="entry-work"><a class="link" href={e.url} target="_blank" rel="noopener noreferrer">Credential ↗</a></p>}
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
