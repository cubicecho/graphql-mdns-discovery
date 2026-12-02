import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

/** A Node HTTP server on a free loopback port; `close` stops it. */
export interface TestServer {
  origin: string;
  close: () => Promise<void>;
}

/**
 * Starts a server whose handler errors become 500s.
 *
 * @param handler - Answers each request.
 * @param [host] - The address to listen on; `0.0.0.0` reaches it on the LAN.
 * @returns The server's loopback origin, and how to close it.
 */
export async function startServer(
  handler: (request: IncomingMessage, response: ServerResponse) => void | Promise<void>,
  host = '127.0.0.1',
): Promise<TestServer> {
  const server = createServer((request, response) => {
    Promise.resolve(handler(request, response)).catch((error: unknown) => {
      response.writeHead(500);
      response.end(String(error));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, host, resolve));
  const address: AddressInfo | string | null = server.address();
  const isPipeOrClosed = address === null || typeof address === 'string';
  if (isPipeOrClosed) {
    throw new Error('A TCP listener reports an AddressInfo');
  }
  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise((resolve, reject) => {
        // A handler that never answers would otherwise hold close() open.
        server.closeAllConnections();
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      }),
  };
}

/** A promise and the function that settles it. */
export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

/**
 * A promise settled from outside.
 *
 * @typeParam T - What the promise resolves to.
 * @returns The promise and its `resolve`.
 */
export function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}
