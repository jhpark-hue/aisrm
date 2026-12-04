import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');

// Smoke Test Configuration
// Purpose: Verify system is functional with minimal load
export const options = {
  vus: 1,
  duration: '1m',
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests should be below 500ms
    http_req_failed: ['rate<0.01'],   // Error rate should be below 1%
    errors: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:7700';

export default function () {
  // Test 1: Health check
  let response = http.get(`${BASE_URL}/api/auth/user`);
  check(response, {
    'health check status 200 or 401': (r) => r.status === 200 || r.status === 401,
  }) || errorRate.add(1);
  apiResponseTime.add(response.timings.duration);

  sleep(1);

  // Test 2: Get metrics (public endpoint)
  response = http.get(`${BASE_URL}/metrics`);
  check(response, {
    'metrics status 200': (r) => r.status === 200,
    'metrics content type': (r) => r.headers['Content-Type'].includes('text/plain'),
  }) || errorRate.add(1);
  apiResponseTime.add(response.timings.duration);

  sleep(1);
}
