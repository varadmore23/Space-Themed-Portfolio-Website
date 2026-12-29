import { useEffect, useRef, useState } from 'preact/hooks';
import type { StationId } from '../../shared/contract';
import { attention, visited } from '../../shared/store';
import { Panel } from '../kit';
import type { GuideEntry } from '../nav';

export function GuidePage({ entries }: { entries: GuideEntry[] }) {
  const seen = visited.value;
  const done = entries.filter((e) => seen.has(e.station)).length;
  return (
    <Panel title="Guide" class="guide">
      <p>{entries.length === 0 ? 'Nothing on the desk opens yet.' : <>These are the things on the desk that open. {done === 0 ? 'None are ticked yet.' : done === entries.length ? 'You have opened all of them.' : 'The ones you have opened are ticked.'}</>}</p>
      {entries.length > 0 && <Chart />}
      <ol class="guide-list">
        {entries.map((e) => {
          const was = seen.has(e.station);
          return (
            <li key={e.station} class={was ? 'was-opened' : ''}>
              <a class="link" href={e.href} onFocus={() => (attention.value = e.station)} onBlur={() => (attention.value = null)}>{e.opens}</a>
              <span class="guide-object">{e.object}</span>
              <span class="guide-state">{was ? 'Opened' : 'Not opened yet'}</span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

type Draw = (canvas: HTMLCanvasElement, visited: ReadonlySet<StationId>) => void;
const load = import.meta.glob<{ drawChart?: Draw; CHART_ASPECT?: number }>('../../objects/chart.ts')['../../objects/chart.ts'];

/** The pencilled plan that also lies on the desk. The list below it says the same thing, so it is hidden from screen readers. */
function Chart() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [draw, set] = useState<{ fn: Draw; aspect: number } | null>(null);
  const seen = visited.value;
  useEffect(() => {
    let on = true;
    Promise.all([load?.(), document.fonts?.load('560 40px "Archivo Variable"').catch(() => null)])
      .then(([m]) => { if (on && m?.drawChart) set({ fn: m.drawChart, aspect: m.CHART_ASPECT ?? 1.42 }); })
      .catch((e) => console.error('The chart could not be drawn', e));
    return () => { on = false; };
  }, []);
  useEffect(() => { if (draw && ref.current) draw.fn(ref.current, seen); }, [draw, seen]);
  if (!draw) return null;
  return <div class="chart" aria-hidden="true"><canvas ref={ref} width={1400} height={Math.round(1400 / draw.aspect)} /></div>;
}
