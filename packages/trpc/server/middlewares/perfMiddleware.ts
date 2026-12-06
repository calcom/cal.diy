import { middleware } from "../trpc";

const perfMiddleware = middleware(async ({ path, type, next }) => {
  const start = performance.now();
  const result = await next();
  const name = `[${result.ok ? "OK" : "ERROR"}][$1] ${type} '${path}'`;
  performance.measure(name, { start, end: performance.now() });
  performance.clearMeasures(name);
  return result;
});

export default perfMiddleware;
