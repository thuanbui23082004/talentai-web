import { z } from 'zod';
import { requireAdmin } from './integration-service';
import { apiError } from '@/server/bff/responses';
import { healthSnapshotSchema } from '@/features/admin/schemas/expansion';
import { systemMetricsSchema } from '@/features/admin/schemas/statistics';

const paths = ['/api/bff/admin/monitoring/health', '/api/bff/admin/stats/system-metrics'];
const reply = (value: unknown) => Response.json(value, { headers: { 'Cache-Control': 'private, no-store' } });
const unavailable = () => apiError(503, 'SERVICE_UNAVAILABLE', 'Không thể thu thập dữ liệu Gateway. Vui lòng thử lại.');
export function isAdminObservabilityRequest(request: Request) { return paths.includes(new URL(request.url).pathname); }

// Only documented numeric Gateway metrics are retained. Internal target URLs/labels
// and all unrelated samples are discarded; no generic Prometheus proxy is exposed.
export function parseGatewayMetrics(text: string) {
  if (text.length > 65536) throw new Error('Metrics too large');
  let requests = 0, errors = 0, duration: number | undefined, count: number | undefined;
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const sample = /^gateway_http_requests_total\{method="([A-Z]+)",status="([1-5]\d\d)"\}\s+(\S+)\s*$/.exec(line);
    if (sample) {
      const value = Number(sample[3]), key = sample[1] + sample[2];
      if (!Number.isSafeInteger(value) || value < 0 || seen.has(key)) throw new Error('Invalid counter');
      seen.add(key); requests += value; if (sample[2].startsWith('5')) errors += value;
    } else {
      const value = /^gateway_http_request_duration_ms_(sum|count)\s+(\S+)\s*$/.exec(line);
      if (!value) continue;
      const number = Number(value[2]);
      if (!Number.isFinite(number) || number < 0 || seen.has(value[1])) throw new Error('Invalid duration');
      seen.add(value[1]);
      if (value[1] === 'sum') duration = number; else count = number;
    }
  }
  if (duration === undefined || count === undefined || !Number.isSafeInteger(count) || count !== requests || !Number.isSafeInteger(requests)) throw new Error('Incomplete Gateway metrics');
  return systemMetricsSchema.parse({ source: 'gateway', scope: 'process-lifetime', requestCount: requests, serverErrorCount: errors,
    ...(requests > 0 ? { apiErrorRate: errors / requests * 100, averageLatencyMs: duration / requests } : {}), collectedAt: new Date().toISOString() });
}

export async function handleAdminObservability(request: Request, baseUrl: string) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  if (request.method !== 'GET') return apiError(405, 'BAD_REQUEST', 'Phương thức không được hỗ trợ.');
  const source = new URL(request.url);
  if (!paths.includes(source.pathname)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy chức năng.');
  if (source.search) return apiError(422, 'VALIDATION_FAILED', 'Phần này là snapshot; không hỗ trợ bộ lọc thời gian.');
  // These are fixed paths at the configured Gateway origin, never user-supplied
  // destinations, service URLs from circuit labels, Actuator or Docker socket.
  async function read(path: '/health' | '/health/ready' | '/metrics') {
    const response = await fetch(new URL(path, baseUrl).href, { headers: { Accept: path === '/metrics' ? 'text/plain' : 'application/json' },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000) });
    const text = await response.text();
    if (text.length > 65536) throw new Error('Response too large');
    return { response, text };
  }
  if (source.pathname.endsWith('system-metrics')) {
    try { const { response, text } = await read('/metrics'); return response.ok ? reply(parseGatewayMetrics(text)) : unavailable(); }
    catch { return unavailable(); }
  }
  const liveness = async () => {
    const start = performance.now();
    const base = { id: 'gateway' as const, name: 'API Gateway', source: 'gateway-liveness' as const };
    try {
      const { response, text } = await read('/health');
      const data = z.object({ status: z.string() }).safeParse(JSON.parse(text));
      return { ...base, checkedAt: new Date().toISOString(), responseTimeMs: Math.round((performance.now() - start) * 100) / 100,
        status: !response.ok ? 'DOWN' as const : data.success && data.data.status === 'ok' ? 'UP' as const : 'UNKNOWN' as const };
    } catch { return { ...base, checkedAt: new Date().toISOString(), status: 'UNAVAILABLE' as const }; }
  };
  const readiness = async () => {
    const base = { id: 'redis' as const, name: 'Redis (qua Gateway)', source: 'gateway-readiness' as const };
    try {
      const { response, text } = await read('/health/ready');
      const body = z.object({ redis: z.enum(['up', 'down']) }).safeParse(JSON.parse(text));
      return { ...base, checkedAt: new Date().toISOString(), status: [200, 503].includes(response.status) && body.success ? body.data.redis === 'up' ? 'UP' as const : 'DOWN' as const : 'UNKNOWN' as const };
    } catch { return { ...base, checkedAt: new Date().toISOString(), status: 'UNAVAILABLE' as const }; }
  };
  const services = await Promise.all([liveness(), readiness()]);
  return reply(healthSnapshotSchema.parse({ scope: 'gateway-readiness', checkedAt: new Date().toISOString(), services }));
}
