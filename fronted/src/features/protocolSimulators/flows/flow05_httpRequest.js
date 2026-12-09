import { createPacketSpec } from '../engine/packetFactory.js';

const DEVICES = [
  { id: 'browser', name: 'React Browser Client', role: 'Fetch API Caller', ip: '192.168.1.30', type: 'client', x: 140, y: 170 },
  { id: 'proxy', name: 'API Gateway / Proxy', role: 'CORS & WAF Check', ip: '10.0.0.10', type: 'firewall', x: 400, y: 170 },
  { id: 'server', name: 'PHP Web Server', role: 'REST Controller (Port 80)', ip: '172.16.10.20', type: 'server', x: 660, y: 170 },
];

const CONNECTIONS = [
  { id: 'b-p', from: 'browser', to: 'proxy', label: 'HTTP/1.1' },
  { id: 'p-s', from: 'proxy', to: 'server', label: 'PHP-FPM / REST' },
];

function makeHttpResponseScenario(code, statusText, desc, outcome, headers, body) {
  return {
    label: `HTTP ${code} ${statusText}`,
    outcome,
    completionBanner: `HTTP ${code} ${statusText}`,
    steps: [
      {
        title: `Browser sends HTTP ${code === 200 ? 'GET / POST' : 'GET'} request`,
        activeEdge: 'b-p',
        highlightDevices: ['browser', 'proxy'],
        deviceStates: { browser: 'Awaiting Response', proxy: 'Inspecting Headers', server: 'Ready' },
        explanation: 'Client sends HTTP method, path, Host, Accept, Content-Type, and session Cookie header.',
        terminology: 'Stateless request contains all authentication cookies & headers.',
        packet: createPacketSpec({
          id: `http-req-${code}`, protocol: 'HTTP/1.1', type: code === 200 ? 'POST/GET' : 'GET',
          label: code === 200 ? 'GET /api/protocols' : `GET /api/resource -> (${code})`,
          from: 'browser', to: 'server', srcPort: '56012', dstPort: '80',
          headers: { Method: code === 200 ? 'GET / POST' : 'GET', Host: 'netprotocol.local', Cookie: 'NETPROTOCOL_SID=redacted', 'Content-Type': 'application/json' },
          payload: code === 200 ? '{"query":"tcp"}' : '(Empty GET body)',
        }),
      },
      {
        title: `Web Server processes & returns HTTP/1.1 ${code} ${statusText}`,
        activeEdge: 'p-s',
        highlightDevices: ['server', 'browser'],
        deviceStates: { browser: `Status ${code}`, proxy: 'Forwarded', server: `${code} Returned` },
        explanation: desc,
        terminology: `HTTP Status Class ${String(code)[0]}xx — ${statusText}.`,
        packet: createPacketSpec({
          id: `http-res-${code}`, protocol: 'HTTP/1.1', type: `HTTP_${code}`,
          label: `${code} ${statusText}`,
          from: 'server', to: 'browser', srcPort: '80', dstPort: '56012',
          state: outcome === 'success' ? 'delivered' : 'error',
          headers,
          payload: body,
        }),
      },
    ],
  };
}

export const httpRequestFlow = {
  id: 'http-request',
  flowNumber: 5,
  name: 'HTTP Request and Response',
  category: 'Application & Web',
  difficulty: 'Beginner',
  summary: 'GET/POST methods, request/response headers, cookies, Content-Type, and HTTP status codes (200..500).',
  supportsInteractive: { srcIp: true, dstIp: true, dstPort: true },
  devices: DEVICES,
  connections: CONNECTIONS,
  defaultScenario: 'ok_200',
  scenarios: {
    ok_200: makeHttpResponseScenario(200, 'OK', 'Server validates cookie & CSRF, queries PDO/MySQL, and returns JSON with Content-Type.', 'success', { Status: '200 OK', 'Content-Type': 'application/json', 'Set-Cookie': 'HttpOnly; SameSite=Lax' }, '{"success":true,"protocol":"TCP"}'),
    moved_301: makeHttpResponseScenario(301, 'Moved Permanently', 'Resource permanently relocated; client follows Location header to new canonical URI.', 'success', { Status: '301 Moved Permanently', Location: 'https://netprotocol.dev/protocols/tcp' }, 'Redirecting to canonical URI...'),
    bad_400: makeHttpResponseScenario(400, 'Bad Request', 'Malformed JSON syntax or invalid input rejected at validation layer.', 'failure', { Status: '400 Bad Request', 'Content-Type': 'application/json' }, '{"success":false,"message":"Malformed JSON body"}'),
    forbidden_403: makeHttpResponseScenario(403, 'Forbidden', 'Authenticated session lacks RBAC permission or failed CSRF check.', 'failure', { Status: '403 Forbidden', 'Content-Type': 'application/json' }, '{"success":false,"message":"Forbidden: missing permission"}'),
    notfound_404: makeHttpResponseScenario(404, 'Not Found', 'Router or controller found no matching endpoint or database record.', 'failure', { Status: '404 Not Found', 'Content-Type': 'application/json' }, '{"success":false,"message":"Resource not found"}'),
    server_500: makeHttpResponseScenario(500, 'Internal Server Error', 'Unhandled server/DB failure caught by ErrorHandler without exposing stack traces.', 'failure', { Status: '500 Internal Server Error', 'Content-Type': 'application/json' }, '{"success":false,"message":"Unexpected server error"}'),
  },
  challenge: {
    question: 'A user is logged in as a student and requests GET /api/admin/users, receiving HTTP 403. Why 403 instead of 401?',
    options: [
      { id: 'authz', label: 'The server authenticated their identity, but RBAC authorization denied the admin permission.' },
      { id: 'dns', label: 'DNS lookup failed for the API host.' },
      { id: 'redirect', label: 'The URL permanently moved to another port.' },
    ],
    correctId: 'authz',
    explanation: 'HTTP 401 means missing/invalid authentication credentials; HTTP 403 means authenticated identity lacks authorization for that resource.',
  },
};
