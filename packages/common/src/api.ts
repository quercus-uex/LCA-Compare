export type ApiResponse<T> = {
  data: T;
};

export type ApiResponseArray<T> = {
  data: T[];
};

export type ApiErrorDto = {
  message: string;
  error: string;
  statusCode: number;
};

export type ResultadoImpactoItemDto = {
  category: string;
  amount: number;
  unit: string;
  count?: number;
};

export type ResultadoImpactoDto = {
  impacto_fertilizantes: ResultadoImpactoItemDto[];
  impacto_manejo_cultivo: ResultadoImpactoItemDto[];
  impacto_pesticidas: ResultadoImpactoItemDto[];
  impacto_sistema_riego: ResultadoImpactoItemDto[];
  impacto_total: ResultadoImpactoItemDto[];
};

/**
 * Enlace estable a un envío de LCA-Capture (`GET /envios/:exportacionId`):
 * el resultado vigente de su campaña y si es el de ese envío.
 */
export type EnvioCaptureDto = {
  exportacionId: string;
  /** Resultado vigente del cultivo (el que se abre); `null` si ya no tiene */
  idResultado: string | null;
  /** `false` si un envío posterior de la misma campaña lo ha sustituido */
  vigente: boolean;
  fechaRecepcion: string;
};
