import { q } from '../../../lib/db.js';
import { cleanTitle } from '../../../lib/access.js';
import { auth } from '../../../lib/auth/server.js';

const json = (data, status = 200) => Response.json(data, { status });
const fail = (error, status) => json({ error }, status);

async function handle(req, { params }) {
  const [root, id, action] = (await params).p;
  const { data: session } = await auth.getSession();
  const user = session?.user;
  if (!user?.id) return fail('Sign in first', 401);
  const uid = user.id;
  const email = (user.email || '').toLowerCase();
  if (root !== 'docs') return fail('Not found', 404);
  try {
    const raw = req.method === 'GET' ? '' : await req.text();
    if (raw.length > 1_000_000) return fail('Document is too large (1 MB max)', 413);
    let body;
    try { body = JSON.parse(raw || '{}') ?? {}; } catch { return fail('Invalid JSON', 400); }

    if (!id) {
      if (req.method === 'GET')
        return json(await q('select id,owner,title,updated from docs where owner=$1 or $2=any(shared) or $1=any(shared) order by updated desc', [uid, email]));
      if (req.method === 'POST') {
        const [d] = await q('insert into docs(owner,title,content) values($1,$2,$3) returning id',
          [uid, cleanTitle(body.title), JSON.stringify(body.content ?? '')]);
        return json(d, 201);
      }
      return fail('Not allowed', 405);
    }
    if (!/^\d{1,9}$/.test(id)) return fail('Not found', 404);
    const [doc] = await q('select * from docs where id=$1', [id]);
    const allowed = !!doc && (doc.owner === uid || doc.shared.includes(uid) || (email && doc.shared.includes(email)));
    if (!allowed) return fail('Document not found or no access', 404);

    if (action === 'share' && req.method === 'POST') {
      if (doc.owner !== uid) return fail('Only the owner can share', 403);
      const other = String(body.email || '').trim().toLowerCase();
      if (!other || other === email) return fail('Enter another user’s email', 400);
      const [d] = await q('update docs set shared=array_append(array_remove(shared,$2),$2) where id=$1 returning shared', [id, other]);
      return json(d);
    }
    if (req.method === 'GET') return json(doc);
    if (req.method === 'PATCH') {
      await q('update docs set title=$2, content=$3, updated=now() where id=$1', [id,
        'title' in body ? cleanTitle(body.title) : doc.title,
        JSON.stringify(body.content ?? doc.content)]);
      return json({ ok: true });
    }
    if (req.method === 'DELETE') {
      if (doc.owner !== uid) return fail('Only the owner can delete', 403);
      await q('delete from docs where id=$1', [id]);
      return json({ ok: true });
    }
    if (action === 'duplicate' && req.method === 'POST') {
      const [d] = await q('insert into docs(owner,title,content) values($1,$2,$3) returning id',
        [uid, cleanTitle((doc.title || 'Untitled document') + ' (Copy)'), JSON.stringify(doc.content ?? '')]);
      return json(d, 201);
    }
    return fail('Not allowed', 405);
  } catch (e) {
    console.error(e);
    return fail('Server error. Please try again.', 500);
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
