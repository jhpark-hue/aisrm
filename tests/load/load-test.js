import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');
const requestCount = new Counter('total_requests');

// Load Test Configuration
// Purpose: Test normal load conditions (ServiceNow baseline: 120 RPS target)
export const options = {
  stages: [
    { duration: '2m', target: 50 },   // Ramp up to 50 VUs
    { duration: '5m', target: 50 },   // Stay at 50 VUs
    { duration: '2m', target: 100 },  // Ramp up to 100 VUs
    { duration: '5m', target: 100 },  // Stay at 100 VUs
    { duration: '2m', target: 0 },    // Ramp down to 0
  ],
  thresholds: {
    // ServiceNow-grade performance targets
    http_req_duration: [
      'p(95)<350',  // 95th percentile < 350ms (ServiceNow baseline)
      'p(99)<500',  // 99th percentile < 500ms
    ],
    http_req_failed: ['rate<0.01'],   // Error rate < 1%
    errors: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:7700';

export default function () {
  const endpoints = [
    '/metrics',
    '/api/auth/user',
  ];

  // Test random endpoint
  const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
  const response = http.get(`${BASE_URL}${endpoint}`);
  
  requestCount.add(1);
  apiResponseTime.add(response.timings.duration);
  
  check(response, {
    'status is 200 or 401': (r) => r.status === 200 || r.status === 401,
    'response time < 350ms': (r) => r.timings.duration < 350,
  }) || errorRate.add(1);

  sleep(Math.random() * 2 + 0.5); // Sleep between 0.5-2.5 seconds
}

export function handleSummary(data) {
  return {
    'load-test-results.json': JSON.stringify(data, null, 2),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const colors = options.enableColors !== false;
  
  let summary = '\n';
  summary += `${indent}=== Load Test Results ===\n`;
  summary += `${indent}Total Requests: ${data.metrics.total_requests?.values.count || 0}\n`;
  summary += `${indent}Request Rate: ${(data.metrics.http_reqs?.values.rate || 0).toFixed(2)} req/s\n`;
  summary += `${indent}Error Rate: ${((data.metrics.errors?.values.rate || 0) * 100).toFixed(2)}%\n`;
  summary += `${indent}\n`;
  summary += `${indent}Response Times:\n`;
  summary += `${indent}  p50: ${(data.metrics.http_req_duration?.values['p(50)'] || 0).toFixed(2)}ms\n`;
  summary += `${indent}  p95: ${(data.metrics.http_req_duration?.values['p(95)'] || 0).toFixed(2)}ms\n`;
  summary += `${indent}  p99: ${(data.metrics.http_req_duration?.values['p(99)'] || 0).toFixed(2)}ms\n`;
  summary += `${indent}  max: ${(data.metrics.http_req_duration?.values.max || 0).toFixed(2)}ms\n`;
  
  return summary;
}
