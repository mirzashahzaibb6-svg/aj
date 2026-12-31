'use client';
import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import { marked } from 'marked';
import { authClient } from '../lib/auth/client.js';

async function api(path, method = 'GET', body) {
  const r = await fetch('/api/' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Request failed');
  return data;
}
const displayName = (user) => user?.name || user?.email || 'User';
function Theme() {
  const toggle = () => localStorage.setItem('theme', document.documentElement.classList.toggle('dark') ? 'dark' : 'light');
  return <button className="ghost-btn" onClick={toggle} aria-label="Toggle dark mode" title="Toggle dark mode">◐ Theme</button>;
}
const Logo = () => <span className="logo" aria-hidden="true" />;

export default function Page() {
  const { data: session, isPending } = authClient.useSession();
  const [doc, setDoc] = useState(null);
  const user = session?.user;
  if (isPending) return <main className="auth-page"><div className="auth-card" style={{maxWidth:420,width:'100%',textAlign:'center'}}><div style={{display:'flex',justifyContent:'center',marginBottom:16}}><Logo /></div><h2 style={{margin:0}}>Ajaia Docs</h2><p className="auth-sub" style={{marginTop:12}}>Loading your workspace…</p></div></main>;
  if (!user) return <AuthScreen />;
  return doc
    ? <Editor key={doc.id} user={user} doc={doc} close={() => setDoc(null)} />
    : <Home user={user} open={setDoc} />;
}

function AuthScreen() {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = mode === 'signup'
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password });
      if (res?.error) throw new Error(res.error.message || 'Authentication failed');
    } catch (err) { setError(err.message || 'Authentication failed'); }
    finally { setBusy(false); }
  }
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <div className="auth-hero">
          <div className="auth-kicker">✦ AJAIA PRIVATE WORKSPACE ✦</div>
          <div className="auth-brand"><Logo /><span>Ajaia Docs</span></div>
          <h1>{mode === 'signup' ? 'Create your premium workspace.' : 'Welcome back to elegance.'}</h1>
          <p className="auth-sub">A refined space for writing, collaborating, and managing your documents with confidence.</p>
          <div className="auth-perks">
            <span>✦ Secure access</span><span>✦ Cloud synced</span><span>✦ Collaborative editing</span>
          </div>
        </div>
        <div className="auth-card">
          <div className="auth-card-top">
            <div>
              <p className="auth-eyebrow">{mode === 'signup' ? 'Get started' : 'Member access'}</p>
              <h2>{mode === 'signup' ? 'Create account' : 'Sign in'}</h2>
            </div>
            <Theme />
          </div>
          <form onSubmit={submit} className="auth-form">
            {mode === 'signup' && (
              <label className="field"><span>Full name</span>
                <input aria-label="Name" placeholder="Enter your name" value={name} onChange={(e) => setName(e.target.value)} required />
              </label>
            )}
            <label className="field"><span>Email address</span>
              <input aria-label="Email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="field"><span>Password</span>
              <input aria-label="Password" type="password" placeholder="Minimum 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </label>
            {error && <p className="error auth-error" role="alert">{error}</p>}
            <button type="submit" className="auth-primary" disabled={busy}>
              {busy ? 'Please wait…' : (mode === 'signup' ? 'Create account' : 'Sign in to workspace')}
            </button>
          </form>
          <div className="auth-divider"><span>or</span></div>
          <button className="auth-secondary" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(''); }}>
            {mode === 'signup' ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
          <p className="auth-note">By continuing, you agree to use this workspace responsibly.</p>
        </div>
      </div>
    </main>
  );
}

function Home({ user, open }) {
  const [docs, setDocs] = useState(null);
  const [tab, setTab] = useState('owned');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState('grid');
  const run = (fn) => fn().catch((e) => setError(e.message));
  const load = () => run(async () => setDocs(await api('docs')));
  useEffect(() => { load(); }, [user.id]);
  const openDoc = (id) => run(async () => open(await api('docs/' + id)));
  const create = (title, content) => run(async () => openDoc((await api('docs', 'POST', { title, content })).id));
  const duplicate = (id) => run(async () => { await api('docs/' + id + '/duplicate', 'POST'); await load(); });
  const removeDoc = (id, title) => run(async () => {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    await api('docs/' + id, 'DELETE'); await load();
  });
  const upload = (e) => run(async () => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) throw new Error('Only .txt and .md files are supported');
    if (file.size > 500_000) throw new Error('File must be under 500 KB');
    const text = await file.text();
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const html = /\.md$/i.test(file.name) ? marked.parse(text) : text.split(/\r?\n/).map((l) => `<p>${esc(l)}</p>`).join('');
    create(file.name.replace(/\.\w+$/, ''), html);
  });
  const list = docs?.filter((d) => (d.owner === user.id) === (tab === 'owned'))
    .filter((d) => d.title.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="app-shell">
      <header className="app-top">
        <div className="app-top-left"><Logo /><div><b className="brand">Ajaia Docs</b><div className="brand-sub">Your premium workspace</div></div></div>
        <div className="app-top-right">
          <Theme />
          <div className="user-pill"><span className="user-dot" />{displayName(user)}</div>
          <button className="ghost-btn" onClick={() => authClient.signOut()}>Sign out</button>
        </div>
      </header>

      <section className="hero-band">
        <div className="wrap hero-inner">
          <div>
            <p className="auth-eyebrow">Workspace</p>
            <h2 className="hero-title">Create something beautiful.</h2>
            <p className="hero-sub">Start a blank document or upload a file. Everything saves to your secure workspace.</p>
          </div>
          <div className="quick-actions">
            <button className="action-card primary-action" onClick={() => create()}>
              <span className="action-icon">+</span>
              <span><b>Blank document</b><small>Start from scratch</small></span>
            </button>
            <label className="action-card">
              <span className="action-icon">↑</span>
              <span><b>Upload file</b><small>.txt or .md</small></span>
              <input type="file" accept=".txt,.md" onChange={upload} />
            </label>
          </div>
        </div>
      </section>

      <main className="wrap dash-main">
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dash-head">
          <div>
            <h3 className="section-title">Your documents</h3>
            <p className="section-sub">Search, manage, and open your work.</p>
          </div>
          <div className="dash-tools">
            <input className="search-input" aria-label="Search documents" placeholder="Search documents..." value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="view-toggle">
              <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}>Grid</button>
              <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>List</button>
            </div>
          </div>
        </div>

        <nav className="tabs modern-tabs">
          {[['owned', 'Owned by me'], ['shared', 'Shared with me']].map(([k, label]) =>
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
        </nav>

        {!list ? <p className="muted">Loading…</p> : !list.length ? (
          <div className="empty-state"><div className="empty-icon">✦</div><h4>No documents found</h4><p>{query ? 'Try a different search.' : 'Create your first document to get started.'}</p></div>
        ) : view === 'grid' ? (
          <div className="doc-grid">
            {list.map((d) => (
              <div className="doc-card" key={d.id}>
                <button className="doc-card-open" onClick={() => openDoc(d.id)}>
                  <div className="doc-preview"><span className="doc-preview-icon">✎</span></div>
                  <div className="doc-card-body">
                    <b className="doc-title">{d.title}</b>
                    <div className="doc-meta"><span>{d.owner === user.id ? 'Owned by you' : 'Shared with you'}</span><span>{new Date(d.updated).toLocaleDateString()}</span></div>
                  </div>
                </button>
                <div className="doc-card-actions">
                  <button onClick={() => duplicate(d.id)}>Duplicate</button>
                  {d.owner === user.id && <button className="danger-btn" onClick={() => removeDoc(d.id, d.title)}>Delete</button>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="doc-list">
            {list.map((d) => (
              <div className="row doc-row" key={d.id}>
                <button className="row-main" onClick={() => openDoc(d.id)}>
                  <Logo /><b>{d.title}</b><span className="muted">{d.owner === user.id ? 'You' : 'Shared'}</span><span className="muted">{new Date(d.updated).toLocaleDateString()}</span>
                </button>
                <div className="row-actions">
                  <button onClick={() => duplicate(d.id)}>Duplicate</button>
                  {d.owner === user.id && <button className="danger-btn" onClick={() => removeDoc(d.id, d.title)}>Delete</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function Editor({ user, doc, close }) {
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState('Saved');
  const [shared, setShared] = useState(doc.shared || []);
  const [sharing, setSharing] = useState(false);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const pending = useRef(null), timer = useRef(), chain = useRef(Promise.resolve(true));

  function flush() {
    clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      const change = pending.current;
      if (!change) return true;
      pending.current = null;
      try {
        await api('docs/' + doc.id, 'PATCH', change);
        if (!pending.current) setStatus('Saved');
        return true;
      } catch (e) {
        pending.current = { ...change, ...pending.current };
        setStatus('Not saved: ' + e.message);
        return false;
      }
    });
    return chain.current;
  }
  function queue(change) {
    pending.current = { ...pending.current, ...change };
    setStatus('Saving…');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  }
  useEffect(() => {
    const warn = (e) => { if (pending.current) e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);

  const editor = useEditor({
    extensions: [StarterKit, Underline], content: doc.content, immediatelyRender: false,
    onUpdate: ({ editor }) => queue({ content: editor.getJSON() }),
  });
  async function share(e) {
    e.preventDefault();
    try { setShared((await api(`docs/${doc.id}/share`, 'POST', { email })).shared); setEmail(''); setNote('Access granted'); }
    catch (err) { setNote(err.message); }
  }
  function exportFile(kind) {
    if (!editor) return;
    const name = (title || 'document').replace(/[^\w\- ]+/g, '').trim() || 'document';
    if (kind === 'txt') {
      const blob = new Blob([editor.getText()], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.txt'; a.click(); URL.revokeObjectURL(a.href);
    } else {
      const blob = new Blob([editor.getHTML()], { type: 'text/html;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.html'; a.click(); URL.revokeObjectURL(a.href);
    }
  }
  if (!editor) return null;
  const c = () => editor.chain().focus();
  const words = editor.getText().trim() ? editor.getText().trim().split(/\s+/).length : 0;
  const chars = editor.getText().length;
  const tools = [
    ['↶', 'Undo', () => c().undo().run()], ['↷', 'Redo', () => c().redo().run()],
    ['B', 'Bold', () => c().toggleBold().run(), 'bold'],
    ['I', 'Italic', () => c().toggleItalic().run(), 'italic'],
    ['U', 'Underline', () => c().toggleUnderline().run(), 'underline'],
    ['• List', 'Bulleted list', () => c().toggleBulletList().run(), 'bulletList'],
    ['1. List', 'Numbered list', () => c().toggleOrderedList().run(), 'orderedList'],
  ];
  const level = [1, 2, 3].find((l) => editor.isActive('heading', { level: l })) || 0;
  return (
    <div className="canvas">
      <div className="top">
        <header className="bar editor-bar">
          <button className="ghost-btn" aria-label="Back to documents" onClick={async () => (await flush()) && close()}><Logo /></button>
          <div className="title-wrap"><input className="title" aria-label="Document name" maxLength={120} value={title}
            onChange={(e) => { setTitle(e.target.value); queue({ title: e.target.value }); }} />
            <small role="status">{status} · {words} words · {chars} chars</small></div>
          <span className="grow" />
          <div className="editor-actions">
            <button className="ghost-btn" onClick={() => exportFile('txt')}>Export TXT</button>
            <button className="ghost-btn" onClick={() => exportFile('html')}>Export HTML</button>
            <Theme />
            <span className="badge">{doc.owner === user.id ? 'Owner' : 'Shared'}</span>
            {doc.owner === user.id && <button className="share" onClick={() => setSharing(!sharing)}>Share</button>}
          </div>
        </header>
        <div className="toolbar">
          <select aria-label="Text style" value={level}
            onChange={(e) => +e.target.value ? c().setHeading({ level: +e.target.value }).run() : c().setParagraph().run()}>
            {['Normal text', 'Heading 1', 'Heading 2', 'Heading 3'].map((t, i) => <option key={t} value={i}>{t}</option>)}
          </select>
          {tools.map(([label, tip, fn, mark]) =>
            <button key={tip} title={tip} aria-label={tip} className={mark && editor.isActive(mark) ? 'on' : ''} onClick={fn}>{label}</button>)}
        </div>
      </div>
      {sharing && <form className="dialog" onSubmit={share}>
        <h3>Share document</h3>
        <p className="muted" style={{marginTop:0}}>Give edit access by email.</p>
        <input type="email" required placeholder="user@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="share" type="submit">Give edit access</button>
        {note && <p>{note}</p>}
        <p className="muted">Access: {[doc.owner === user.id ? displayName(user) : 'Owner', ...shared].join(', ')}</p>
        <button type="button" className="ghost-btn" onClick={() => setSharing(false)}>Done</button>
      </form>}
      <EditorContent editor={editor} className="page" />
    </div>
  );
}
