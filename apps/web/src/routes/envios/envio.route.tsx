import type { EnvioCaptureDto } from 'common/api';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { ApiError, apiFetch } from '../../common/api.ts';
import { ErrorAlert, Page } from '../../components/ui/index.ts';
import { ParcelaDetailSkeleton } from '../parcelas/parcelas-states.component.tsx';

/** Estado con el que se abre el resultado desde un envío ya sustituido */
export type EnvioLinkState = { envioSustituido?: boolean };

/**
 * Enlace estable a un envío de LCA-Capture (`/envios/:exportacionId`): abre el
 * resultado vigente de su parcela y campaña y avisa si ya no es el del envío
 */
export const EnvioRoute = () => {
  const { exportacionId } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    if (!exportacionId) return;
    setError(false);
    apiFetch<EnvioCaptureDto>(`/envios/${encodeURIComponent(exportacionId)}`)
      .then((envio) => {
        if (!envio.idResultado) {
          void navigate('/404', { replace: true });
          return;
        }
        const state: EnvioLinkState | undefined = envio.vigente ? undefined : { envioSustituido: true };
        void navigate(`/resultados/${envio.idResultado}`, { replace: true, state });
      })
      .catch((e: unknown) => {
        // Con sesión, un envío ajeno se trata igual que uno inexistente
        if (e instanceof ApiError && (e.status === 404 || e.status === 401)) {
          void navigate('/404', { replace: true });
        } else {
          setError(true);
        }
      });
  }, [exportacionId, navigate]);

  useEffect(load, [load]);

  if (error) {
    return (
      <Page>
        <ErrorAlert message={t('envios.loadError')} onRetry={load} />
      </Page>
    );
  }
  return <ParcelaDetailSkeleton />;
};
