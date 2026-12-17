export interface Api {
  health(): Promise<'ok'>;
}
