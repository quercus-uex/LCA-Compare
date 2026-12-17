/** Parámetro de la URL del login con la ruta a la que volver tras entrar */
export const PARAMETRO_VOLVER = 'volver';

const RUTA_LOGIN = '/auth/login';

/**
 * Devuelve `valor` si es una ruta interna de la aplicación a la que se puede
 * volver tras iniciar sesión, o `null` si no lo es. Solo se aceptan rutas
 * absolutas del mismo origen (`/resultados/…`): nada de esquemas, `//host`,
 * barras invertidas ni caracteres de control, que permitirían redirigir a otro
 * sitio (open redirect). El propio login tampoco es un destino válido.
 */
export function rutaDeVueltaSegura(
  valor: string | null | undefined,
): string | null {
  if (typeof valor !== 'string' || valor.length === 0 || valor.length > 2048)
    return null;
  if (!valor.startsWith('/') || valor.startsWith('//')) return null;
  // Los navegadores tratan «\» como «/» («/\evil.com» sería otro origen)
  if (valor.includes('\\')) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(valor)) return null;

  // Comprobación final con el analizador de URL: debe quedarse en el mismo origen
  const base = 'http://origen.invalid';
  let url: URL;
  try {
    url = new URL(valor, base);
  } catch {
    return null;
  }
  if (url.origin !== base) return null;
  if (url.pathname === RUTA_LOGIN || url.pathname.startsWith(`${RUTA_LOGIN}/`))
    return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Ruta del login que, tras entrar, vuelve a `ruta` (si es segura) */
export function rutaLoginConVuelta(ruta: string): string {
  const vuelta = rutaDeVueltaSegura(ruta);
  return vuelta
    ? `${RUTA_LOGIN}?${PARAMETRO_VOLVER}=${encodeURIComponent(vuelta)}`
    : RUTA_LOGIN;
}
