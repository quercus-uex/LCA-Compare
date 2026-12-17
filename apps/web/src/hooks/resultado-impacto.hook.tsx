import type { ImpactoEtapasDto, VersionDatosImpacto } from 'common/etapas';
import { createContext, useContext, useMemo } from 'react';
import { apiFetch } from '../common/api.ts';
import type { Cultivo } from './parcela.hook.tsx';

type MetodoImpacto = {
  id: string;
  nombre: string;
}

export type ResultadoImpacto = {
  id: string;
  /** Tal como se guardó (v1 o v2): solo para exportarlo; para leerlo, `impactoEtapas` */
  datos: object;
  versionDatos: VersionDatosImpacto;
  /** Forma común de `datos` (etapas + total) que da el servidor */
  impactoEtapas: ImpactoEtapasDto;
  impacto: MetodoImpacto;
  cultivo: Cultivo;
}

type ResultadoImpactoContextType = {
  getById: (id: string) => Promise<ResultadoImpacto>;
}

const ResultadoImpactoContext = createContext<ResultadoImpactoContextType | undefined>(undefined);

export function ResultadoImpactoProvider({ children }: { children: React.ReactNode }) {

  const getById = async (id: string) => apiFetch<ResultadoImpacto>(`/resultado/${id}`);

  const value = useMemo(() => ({ getById }), []);
  return (
    <ResultadoImpactoContext.Provider value={value}>{children}</ResultadoImpactoContext.Provider>
  )
}

export function useResultadoImpacto() {
  const context = useContext(ResultadoImpactoContext);
  if (!context) {
    throw new Error('useResultadoImpacto debe usarse dentro de ResultadoImpactoProvider');
  }
  return context;
}
