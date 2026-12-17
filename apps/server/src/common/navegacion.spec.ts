import { rutaDeVueltaSegura, rutaLoginConVuelta } from 'common/navegacion';

// Vuelta del login de la web (packages/common/src/navegacion.ts): la web no
// tiene pruebas propias, así que la función pura se prueba aquí
describe('common/navegacion', () => {
  describe('rutaDeVueltaSegura', () => {
    it.each([
      ['/envios/0b9b1f1e-5d0c-4f5a-9f0e-6a3c2b1d4e5f'],
      ['/resultados/abc'],
      ['/parcelas/p1?pagina=2#mapa'],
    ])('accepts the internal route %p', (ruta) => {
      expect(rutaDeVueltaSegura(ruta)).toBe(ruta);
    });

    it.each([
      ['empty', ''],
      ['null', null],
      ['undefined', undefined],
      ['an absolute URL', 'https://evil.example/resultados/1'],
      ['a protocol-relative URL', '//evil.example/x'],
      ['a backslash host', '/\\evil.example'],
      ['a backslash anywhere', '/resultados\\..\\x'],
      ['a javascript: URL', 'javascript:alert(1)'],
      ['a relative path', 'resultados/1'],
      ['a control character', '/\t/evil.example'],
      ['the login itself', '/auth/login?volver=/x'],
      ['a path that normalizes to the login', '/a/../auth/login'],
      ['an encoded-dot path to the login', '/x/%2e%2e/auth/login'],
      ['a very long value', `/${'a'.repeat(3000)}`],
    ])('rejects %s', (_name, ruta) => {
      expect(rutaDeVueltaSegura(ruta)).toBeNull();
    });
  });

  describe('rutaLoginConVuelta', () => {
    it('encodes the route to come back to', () => {
      expect(rutaLoginConVuelta('/envios/e1?x=1')).toBe(
        '/auth/login?volver=%2Fenvios%2Fe1%3Fx%3D1',
      );
    });

    it('falls back to the plain login for unsafe routes', () => {
      expect(rutaLoginConVuelta('//evil.example')).toBe('/auth/login');
    });

    it('round-trips through URLSearchParams back to the same safe route', () => {
      const login = rutaLoginConVuelta('/resultados/r1?a=b&c=d');
      const volver = new URLSearchParams(login.split('?')[1]).get('volver');
      expect(rutaDeVueltaSegura(volver)).toBe('/resultados/r1?a=b&c=d');
    });
  });
});
