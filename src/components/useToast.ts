import { createContext, useContext } from 'react';

export const TOAST_MS = 6000;

export interface ToastAction {
  label: string;
  onAction(): void;
}
export interface ToastApi {
  show(message: string, action?: ToastAction): void;
}

export const ToastContext = createContext<ToastApi>({ show: () => {} });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}
