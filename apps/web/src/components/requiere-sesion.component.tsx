import { rutaLoginConVuelta } from 'common/navegacion';
import { type ReactNode, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../hooks/auth.hook.tsx';

/**
 * Pide iniciar sesión antes de mostrar una vista que la necesita. Sin sesión
 * lleva al login con la vuelta a esta misma ruta (`?volver=`), así un enlace
 * (p. ej. el de un envío de LCA-Capture) se abre tras entrar
 */
export const RequiereSesion = ({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) => {
  const { usuario, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const sinSesion = !loading && !usuario;

  useEffect(() => {
    if (sinSesion) {
      void navigate(rutaLoginConVuelta(`${location.pathname}${location.search}${location.hash}`), { replace: true });
    }
  }, [sinSesion, location.pathname, location.search, location.hash, navigate]);

  return loading || sinSesion ? fallback : children;
};
