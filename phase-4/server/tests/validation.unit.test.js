process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test_secret_cranny';

const { validateAuthInput, validateNotesInput } = require('../middleware/validation');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('Unit: middleware de validación', () => {
  test('validateAuthInput rechaza si falta email o password', () => {
    const req = { body: { email: 'test@cranny.app' } };
    const res = createMockRes();
    const next = jest.fn();

    validateAuthInput(req, res, next);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Email y contraseña son requeridos' });
    expect(next).not.toHaveBeenCalled();
  });

  test('validateAuthInput llama a next() con datos válidos', () => {
    const req = { body: { email: 'test@cranny.app', password: 'secret' } };
    const res = createMockRes();
    const next = jest.fn();

    validateAuthInput(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  test('validateNotesInput rechaza título vacío', () => {
    const req = { body: { title: '   ', content: 'Hola' } };
    const res = createMockRes();
    const next = jest.fn();

    validateNotesInput(req, res, next);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'El título es requerido' });
    expect(next).not.toHaveBeenCalled();
  });

  test('validateNotesInput rechaza si falta content', () => {
    const req = { body: { title: 'Mi nota' } };
    const res = createMockRes();
    const next = jest.fn();

    validateNotesInput(req, res, next);

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'El contenido es requerido' });
    expect(next).not.toHaveBeenCalled();
  });

  test('validateNotesInput llama a next() con nota válida', () => {
    const req = { body: { title: 'Mi nota', content: '' } };
    const res = createMockRes();
    const next = jest.fn();

    validateNotesInput(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});
