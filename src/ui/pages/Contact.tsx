import { useRef, useState } from 'preact/hooks';
import { content } from '../../content';
import { CopyButton, Panel, SampleTag } from '../kit';

type Send = 'idle' | 'sending' | 'sent' | 'failed';
function MessageForm({ endpoint }: { endpoint: string }) {
  const [state, set] = useState<Send>('idle');
  const form = useRef<HTMLFormElement>(null);
  const submit = async (e: Event) => {
    e.preventDefault();
    if (state === 'sending') return;
    set('sending');
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
    try {
      const r = await fetch(endpoint, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: stop.signal,
        body: JSON.stringify(Object.fromEntries(new FormData(form.current!))),
      });
      if (!r.ok || r.redirected) throw new Error(String(r.status));
      form.current!.reset();
      set('sent');
    } catch { set('failed'); } finally { clearTimeout(timer); }
  };
  return (
    <form ref={form} class="message" onSubmit={submit}>
      <h2>Send a message</h2>
      <label>Your name<input name="name" autocomplete="name" required /></label>
      <label>Your email<input name="email" type="email" autocomplete="email" required /></label>
      <label>Message<textarea name="message" rows={5} required /></label>
      <button class="btn solid" type="submit" aria-disabled={state === 'sending'}>{state === 'sending' ? 'Sending' : 'Send message'}</button>
      <p role="status">
        {state === 'sent' && 'Your message was delivered.'}
        {state === 'failed' && 'Your message was not delivered. Your text is still here: try again, or use the email address above.'}
      </p>
    </form>
  );
}

export function ContactPage() {
  const { identity: me, links, contactEndpoint } = content;
  return (
    <Panel title="Contact" class="contact">
      {me.email && (
        <section class="email" aria-label="Email">
          <p id="email-address" class="email-address">{me.sample ? me.email : <a class="mail" href={`mailto:${me.email}`}>{me.email}</a>}</p>
          <div class="email-actions">
            <CopyButton text={me.email} label="Copy email" name="Email" selectId="email-address" class="btn solid" />
          </div>
          {me.sample && <p class="quiet"><SampleTag /> This address does not receive mail. Set yours in content/identity.ts.</p>}
        </section>
      )}
      {links.length > 0 && (
        <section class="elsewhere"><h2>Elsewhere</h2>
          <ul>{links.map((l) => (
            <li key={l.label} class={l.sample ? undefined : 'with-copy'}>
              {l.sample ? <span>{l.label} <span class="quiet">address not set</span> <SampleTag /></span>
                : <><a class="link" href={l.url} target="_blank" rel="noopener noreferrer me">{l.label} ↗</a><CopyButton text={l.url} label={`Copy ${l.label} link`} name={l.label} /></>}
            </li>
          ))}</ul>
        </section>
      )}
      {me.location && <section class="elsewhere"><h2>Based in</h2><p>{me.location}</p></section>}
      {contactEndpoint && <MessageForm endpoint={contactEndpoint} />}
    </Panel>
  );
}
