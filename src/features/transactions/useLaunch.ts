import { createContext, useContext } from 'react';
import type { Transaction } from './api';

export interface LaunchApi {
  /** Abre o painel Lançar; com um lançamento, abre a edição dele. */
  open(initial?: Transaction): void;
}

export const LaunchContext = createContext<LaunchApi>({ open: () => {} });

export function useLaunch(): LaunchApi {
  return useContext(LaunchContext);
}
