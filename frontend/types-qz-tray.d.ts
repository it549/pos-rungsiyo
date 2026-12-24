// qz-tray ships without types; this covers the parts lib/qz.ts uses.
declare module "qz-tray" {
  type Executor = (resolve: (value: string) => void, reject: (reason?: unknown) => void) => void;
  const qz: {
    websocket: { isActive(): boolean; connect(options?: { retries?: number; delay?: number }): Promise<void> };
    security: {
      setCertificatePromise(executor: Executor): void;
      setSignatureAlgorithm(algorithm: "SHA512"): void;
      setSignaturePromise(factory: (request: string) => Executor): void;
    };
    printers: { find(query?: string): Promise<string | string[]> };
    configs: { create(printer: string | string[], options?: Record<string, unknown>): unknown };
    print(config: unknown, data: unknown[]): Promise<void>;
  };
  export default qz;
}
