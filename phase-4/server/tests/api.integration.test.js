process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test_secret_cranny';

const request = require('supertest');
const app = require('../server');

describe('Integration: CrannyNotes API & PWA', () => {
  let token = '';
  let noteId = '';
  let tagId = '';

  test('GET /api/health responde ok con phase 4', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'cranny-notes-api', phase: 4 });
  });

  test('GET /manifest.json y /sw.js sirven archivos PWA', async () => {
    const manifestRes = await request(app).get('/manifest.json');
    expect(manifestRes.status).toBe(200);
    expect(manifestRes.body.short_name).toBe('CrannyNotes');

    const swRes = await request(app).get('/sw.js');
    expect(swRes.status).toBe(200);
    expect(swRes.text).toContain('cranny-pwa-v4');
  });

  test('POST /api/auth/register crea usuario y devuelve JWT', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'ana@cranny.app', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('ana@cranny.app');
    token = res.body.token;
  });

  test('POST /api/auth/login valida credenciales', async () => {
    const badRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@cranny.app', password: 'wrong' });
    expect(badRes.status).toBe(401);

    const okRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@cranny.app', password: 'password123' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();
  });

  test('Rutas protegidas rechazan peticiones sin token', async () => {
    const res = await request(app).get('/api/notes');
    expect(res.status).toBe(401);
  });

  test('CRUD de etiquetas (/api/tags)', async () => {
    const createRes = await request(app)
      .post('/api/tags')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'trabajo' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.tag.name).toBe('trabajo');
    tagId = createRes.body.tag.id;

    const listRes = await request(app)
      .get('/api/tags')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.tags).toHaveLength(1);
  });

  test('CRUD de notas (/api/notes) y exportación (/api/export)', async () => {
    const createRes = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Nota de prueba',
        content: 'Contenido en **Markdown**',
        favorite: true,
        tagIds: [tagId],
      });

    expect(createRes.status).toBe(201);
    noteId = createRes.body.note.id;
    expect(createRes.body.note.title).toBe('Nota de prueba');
    expect(createRes.body.note.favorite).toBe(true);

    const listRes = await request(app)
      .get('/api/notes?search=Markdown')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.notes).toHaveLength(1);

    const updateRes = await request(app)
      .put(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Nota actualizada', content: 'Nuevo texto', favorite: false });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.note.title).toBe('Nota actualizada');

    const exportJson = await request(app)
      .get('/api/export?format=json')
      .set('Authorization', `Bearer ${token}`);
    expect(exportJson.status).toBe(200);
    expect(exportJson.body.notes).toHaveLength(1);

    const exportMd = await request(app)
      .get('/api/export?format=markdown')
      .set('Authorization', `Bearer ${token}`);
    expect(exportMd.status).toBe(200);
    expect(exportMd.text).toContain('## Nota actualizada');

    const delRes = await request(app)
      .delete(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.ok).toBe(true);
  });
});
