const KEY = 'myfinance:simulation';

/** Valores do simulador da página inicial, em centavos. */
export interface Simulation {
  income: number;
  fixed: number;
  groceries: number;
}

/** Guardado no navegador: o link de confirmação do cadastro costuma abrir em outra aba. */
export function saveSimulation(values: Simulation) {
  localStorage.setItem(KEY, JSON.stringify(values));
}

export function readSimulation(): Simulation | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Simulation | null;
    const values = saved && [saved.income, saved.fixed, saved.groceries];
    return values?.every((v) => Number.isInteger(v) && v >= 0) ? saved! : undefined;
  } catch {
    return undefined;
  }
}

export function forgetSimulation() {
  localStorage.removeItem(KEY);
}
