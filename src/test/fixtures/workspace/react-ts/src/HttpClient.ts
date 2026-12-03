export class HttpClient {
  async post<T>(path: string, body: unknown): Promise<T> {
    return { ...(body as object), id: `response:${path}` } as T;
  }
}
