/** Conversiones de tasas. El mes son 30 días y el año 365 (`docs/calculos.md`, «Tasas»). Todas las tasas son fracciones. */

export const DIAS_MES = 30
export const DIAS_ANIO = 365

/** Tasa que paga un plazo fijo o un préstamo cada 30 días. */
export const tnaATasa30 = (tna: number): number => (tna * DIAS_MES) / DIAS_ANIO

export const tasa30ATna = (tasa30: number): number => (tasa30 * DIAS_ANIO) / DIAS_MES

/** Factor por el que la cuenta remunerada multiplica el saldo cada día. */
export const tnaAFactorDiario = (tna: number): number => 1 + tna / DIAS_ANIO

/** Tasa efectiva de 30 días de una cuenta que capitaliza a diario. */
export const tnaDiariaATasa30 = (tna: number): number => tnaAFactorDiario(tna) ** DIAS_MES - 1

export const tasa30ATea = (tasa30: number): number => (1 + tasa30) ** (DIAS_ANIO / DIAS_MES) - 1

/** TEA de una cuenta que capitaliza a diario. */
export const tnaDiariaATea = (tna: number): number => tnaAFactorDiario(tna) ** DIAS_ANIO - 1

export const interanualATasa30 = (anual: number): number =>
  (1 + anual) ** (DIAS_MES / DIAS_ANIO) - 1

/** Cuánto se multiplica en `dias` algo que varía `tasa30` cada 30 días (inflación, UVA, dólar). */
export const factorAcumulado = (tasa30: number, dias: number): number =>
  (1 + tasa30) ** (dias / DIAS_MES)

/** Cuánto se multiplica en `dias` algo que varía `anual` por año (inflación en dólares). */
export const factorAcumuladoAnual = (anual: number, dias: number): number =>
  (1 + anual) ** (dias / DIAS_ANIO)
