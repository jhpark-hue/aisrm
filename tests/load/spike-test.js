import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');

// Spike Test Configuration
// Purpose: Test system behavior under sudden traffic spikes
export const options = {
  stages: [
    { duration: '30s', target: 10 },    // Low baseline
    { duration: '30s', target: 10 },    // Stay at baseline
    { duration: '10s', target: 500 },   // Sudden spike to 500 VUs
    { duration: '3m', target: 500 },    // Maintain spike
    { duration: '10s', target: 10 },    // Drop back to baseline
    { duration: '1m', target: 10 },     // Recovery period
    { duration: '10s', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],  // More relaxed threshold for spikes
    http_req_failed: ['rate<0.1'],      // Allow 10% error rate during spike
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:7700';

export default function () {
  const response = http.get(`${BASE_URL}/metrics`);
  
  apiResponseTime.add(response.timings.duration);
  
  check(response, {
    'status is 200': (r) => r.status === 200,
  }) || errorRate.add(1);

  sleep(Math.random() * 0.5); // Minimal sleep during spike
}
