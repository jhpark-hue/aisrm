import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');

// Stress Test Configuration
// Purpose: Test system limits and breaking points
export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Ramp up to normal load
    { duration: '5m', target: 100 },   // Stay at normal load
    { duration: '2m', target: 200 },   // Increase to 2x normal
    { duration: '5m', target: 200 },   // Stay at 2x
    { duration: '2m', target: 300 },   // Push to 3x
    { duration: '5m', target: 300 },   // Stay at 3x
    { duration: '2m', target: 400 },   // Push to 4x (stress)
    { duration: '5m', target: 400 },   // Stay at stress level
    { duration: '5m', target: 0 },     // Ramp down (recovery)
  ],
  thresholds: {
    // Relaxed thresholds for stress test
    http_req_duration: [
      'p(95)<1000',  // 95th percentile < 1s
      'p(99)<2000',  // 99th percentile < 2s
    ],
    http_req_failed: ['rate<0.05'],   // Error rate < 5%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:7700';

export default function () {
  const response = http.get(`${BASE_URL}/metrics`);
  
  apiResponseTime.add(response.timings.duration);
  
  check(response, {
    'status is 200': (r) => r.status === 200,
  }) || errorRate.add(1);

  sleep(Math.random() * 1 + 0.2); // Sleep between 0.2-1.2 seconds
}
