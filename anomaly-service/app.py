#!/usr/bin/env python3
"""
AISRM 이상치 탐지 마이크로서비스
PyOD 기반 이상치 탐지 및 예측
"""
import os
import json
import time
from datetime import datetime, timedelta
from flask import Flask, request, jsonify
from flask_cors import CORS
import psycopg2
from psycopg2.extras import RealDictCursor
from anomaly_detector import AnomalyDetector

app = Flask(__name__)
CORS(app)

# 데이터베이스 연결
def get_db_connection():
    return psycopg2.connect(
        os.environ["DATABASE_URL"],
        cursor_factory=RealDictCursor
    )

# 이상치 탐지기 초기화
detector = AnomalyDetector()

@app.route('/health', methods=['GET'])
def health_check():
    """헬스체크 엔드포인트"""
    return jsonify({"status": "healthy", "service": "anomaly-detector"}), 200

@app.route('/api/anomaly/detect', methods=['POST'])
def detect_anomalies():
    """
    로그 데이터 기반 이상치 탐지
    
    Request Body:
    {
        "server_id": "server-a",
        "hours": 24,
        "algorithm": "iforest"  # iforest, lof, copod
    }
    """
    try:
        data = request.json
        server_id = data.get('server_id')
        hours = data.get('hours', 24)
        algorithm = data.get('algorithm', 'iforest')
        
        if not server_id:
            return jsonify({"error": "server_id is required"}), 400
        
        # 데이터베이스에서 로그 데이터 조회
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # 지정된 시간 범위의 로그 가져오기
        since = int((datetime.now() - timedelta(hours=hours)).timestamp())
        cursor.execute("""
            SELECT 
                timestamp,
                log_level,
                COUNT(*) as count
            FROM server_logs
            WHERE server_id = %s AND timestamp >= %s
            GROUP BY timestamp, log_level
            ORDER BY timestamp
        """, (server_id, since))
        
        logs = cursor.fetchall()
        
        if not logs:
            return jsonify({
                "message": "No log data found",
                "anomalies": []
            }), 200
        
        # 이상치 탐지 실행
        anomalies = detector.detect(logs, algorithm=algorithm)
        
        # 탐지된 이상치를 데이터베이스에 저장
        for anomaly in anomalies:
            cursor.execute("""
                INSERT INTO anomalies (
                    server_id, anomaly_type, severity, detected_at,
                    description, metric_name, metric_value, threshold_value,
                    confidence_score, metadata, created_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, (
                server_id,
                anomaly['type'],
                anomaly['severity'],
                anomaly['detected_at'],
                anomaly['description'],
                anomaly['metric_name'],
                str(anomaly['metric_value']),
                str(anomaly.get('threshold_value', 0)),
                str(anomaly['confidence_score']),
                json.dumps(anomaly.get('metadata', {})),
                int(time.time())
            ))
        
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": f"Detected {len(anomalies)} anomalies",
            "anomalies": anomalies
        }), 200
        
    except Exception as e:
        app.logger.error(f"Error detecting anomalies: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/anomaly/predict', methods=['POST'])
def predict_metrics():
    """
    시계열 데이터 기반 예측
    
    Request Body:
    {
        "server_id": "server-a",
        "prediction_type": "error_rate",
        "horizon": "24h"  # 1h, 24h, 7d, 30d
    }
    """
    try:
        data = request.json
        server_id = data.get('server_id')
        prediction_type = data.get('prediction_type', 'error_rate')
        horizon = data.get('horizon', '24h')
        
        if not server_id:
            return jsonify({"error": "server_id is required"}), 400
        
        # 데이터베이스에서 과거 데이터 조회
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # 과거 7일간의 데이터로 예측
        since = int((datetime.now() - timedelta(days=7)).timestamp())
        cursor.execute("""
            SELECT 
                timestamp,
                log_level,
                COUNT(*) as count
            FROM server_logs
            WHERE server_id = %s AND timestamp >= %s
            GROUP BY timestamp, log_level
            ORDER BY timestamp
        """, (server_id, since))
        
        logs = cursor.fetchall()
        
        if not logs:
            return jsonify({
                "message": "Insufficient data for prediction",
                "prediction": None
            }), 200
        
        # 예측 실행
        prediction = detector.predict(logs, prediction_type=prediction_type, horizon=horizon)
        
        # 예측 결과를 데이터베이스에 저장
        cursor.execute("""
            INSERT INTO predictions (
                server_id, prediction_type, predicted_at, prediction_horizon,
                predicted_value, confidence_interval_lower, confidence_interval_upper,
                model_name, metadata, created_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            server_id,
            prediction_type,
            int(time.time()),
            horizon,
            str(prediction['predicted_value']),
            str(prediction.get('confidence_interval_lower', 0)),
            str(prediction.get('confidence_interval_upper', 0)),
            prediction['model_name'],
            json.dumps(prediction.get('metadata', {})),
            int(time.time())
        ))
        
        conn.commit()
        cursor.close()
        conn.close()
        
        return jsonify({
            "message": "Prediction completed",
            "prediction": prediction
        }), 200
        
    except Exception as e:
        app.logger.error(f"Error predicting metrics: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/anomaly/stats', methods=['GET'])
def get_anomaly_stats():
    """이상치 통계 조회"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # 최근 24시간 이상치 통계
        since = int((datetime.now() - timedelta(hours=24)).timestamp())
        cursor.execute("""
            SELECT 
                severity,
                COUNT(*) as count
            FROM anomalies
            WHERE detected_at >= %s
            GROUP BY severity
        """, (since,))
        
        stats = cursor.fetchall()
        cursor.close()
        conn.close()
        
        return jsonify({
            "period": "24h",
            "stats": [dict(row) for row in stats]
        }), 200
        
    except Exception as e:
        app.logger.error(f"Error getting anomaly stats: {str(e)}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=False)
