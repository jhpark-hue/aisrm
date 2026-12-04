#!/usr/bin/env python3
"""
이상치 탐지 및 예측 모듈
PyOD 기반 다양한 알고리즘 지원
"""
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from pyod.models.iforest import IForest
from pyod.models.lof import LOF
from pyod.models.copod import COPOD
from sklearn.preprocessing import StandardScaler

class AnomalyDetector:
    """이상치 탐지 및 예측 클래스"""
    
    def __init__(self):
        self.models = {
            'iforest': IForest(contamination=0.1, random_state=42),
            'lof': LOF(contamination=0.1),
            'copod': COPOD(contamination=0.1)
        }
        self.scaler = StandardScaler()
    
    def detect(self, logs, algorithm='iforest'):
        """
        로그 데이터에서 이상치 탐지
        
        Args:
            logs: 로그 데이터 (리스트 or DataFrame)
            algorithm: 사용할 알고리즘 (iforest, lof, copod)
        
        Returns:
            이상치 리스트
        """
        try:
            # DataFrame으로 변환
            if isinstance(logs, list):
                df = pd.DataFrame(logs)
            else:
                df = logs
            
            if df.empty:
                return []
            
            # 특성 추출
            features = self._extract_features(df)
            
            if features.empty or len(features) < 2:
                return []
            
            # 정규화
            X = self.scaler.fit_transform(features)
            
            # 모델 선택 및 학습
            model = self.models.get(algorithm, self.models['iforest'])
            model.fit(X)
            
            # 이상치 예측
            predictions = model.predict(X)  # 0: normal, 1: anomaly
            scores = model.decision_scores_
            
            # 이상치 필터링 및 결과 생성
            anomalies = []
            for idx, (pred, score) in enumerate(zip(predictions, scores)):
                if pred == 1:  # 이상치인 경우
                    row = df.iloc[idx]
                    
                    # 심각도 결정 (점수 기반)
                    score_percentile = (score - scores.min()) / (scores.max() - scores.min()) * 100
                    if score_percentile >= 90:
                        severity = 'critical'
                    elif score_percentile >= 70:
                        severity = 'high'
                    elif score_percentile >= 50:
                        severity = 'medium'
                    else:
                        severity = 'low'
                    
                    anomaly = {
                        'type': 'frequency',
                        'severity': severity,
                        'detected_at': int(row['timestamp']) if 'timestamp' in row else int(datetime.now().timestamp()),
                        'description': f"{algorithm.upper()} 알고리즘이 이상 패턴을 탐지했습니다 (점수: {score:.2f})",
                        'metric_name': 'log_frequency',
                        'metric_value': float(row.get('count', 0)),
                        'threshold_value': float(scores.mean()),
                        'confidence_score': min(score_percentile / 100, 1.0),
                        'metadata': {
                            'algorithm': algorithm,
                            'score': float(score),
                            'log_level': row.get('log_level', 'unknown')
                        }
                    }
                    anomalies.append(anomaly)
            
            return anomalies
            
        except Exception as e:
            print(f"Error in anomaly detection: {str(e)}")
            return []
    
    def predict(self, logs, prediction_type='error_rate', horizon='24h'):
        """
        시계열 데이터 기반 예측
        
        Args:
            logs: 로그 데이터
            prediction_type: 예측 유형
            horizon: 예측 시간 범위
        
        Returns:
            예측 결과
        """
        try:
            # DataFrame으로 변환
            if isinstance(logs, list):
                df = pd.DataFrame(logs)
            else:
                df = logs
            
            if df.empty:
                return None
            
            # 에러 로그만 필터링
            error_logs = df[df['log_level'] == 'error'] if 'log_level' in df.columns else df
            
            # 시간별 집계
            if 'timestamp' in error_logs.columns:
                error_logs['datetime'] = pd.to_datetime(error_logs['timestamp'], unit='s')
                hourly_errors = error_logs.groupby(error_logs['datetime'].dt.floor('H')).size()
            else:
                hourly_errors = pd.Series([len(error_logs)])
            
            # 단순 이동 평균 기반 예측 (간단한 예측 모델)
            if len(hourly_errors) >= 24:
                # 최근 24시간 평균
                recent_avg = hourly_errors.tail(24).mean()
                # 추세 계산
                trend = (hourly_errors.tail(12).mean() - hourly_errors.head(12).mean()) / 12
            else:
                recent_avg = hourly_errors.mean()
                trend = 0
            
            # 예측값 계산
            horizon_hours = self._parse_horizon(horizon)
            predicted_value = max(0, recent_avg + (trend * horizon_hours))
            
            # 신뢰구간 (표준편차 기반)
            std = hourly_errors.std() if len(hourly_errors) > 1 else predicted_value * 0.2
            confidence_interval_lower = max(0, predicted_value - 1.96 * std)
            confidence_interval_upper = predicted_value + 1.96 * std
            
            return {
                'predicted_value': float(predicted_value),
                'confidence_interval_lower': float(confidence_interval_lower),
                'confidence_interval_upper': float(confidence_interval_upper),
                'model_name': 'moving_average',
                'metadata': {
                    'recent_average': float(recent_avg),
                    'trend': float(trend),
                    'std': float(std),
                    'data_points': len(hourly_errors)
                }
            }
            
        except Exception as e:
            print(f"Error in prediction: {str(e)}")
            return None
    
    def _extract_features(self, df):
        """로그 데이터에서 특성 추출"""
        try:
            features = pd.DataFrame()
            
            # 로그 개수
            if 'count' in df.columns:
                features['log_count'] = df['count'].astype(float)
            
            # 에러 레벨별 카운트
            if 'log_level' in df.columns:
                level_dummies = pd.get_dummies(df['log_level'], prefix='level')
                features = pd.concat([features, level_dummies], axis=1)
            
            # 시간 기반 특성
            if 'timestamp' in df.columns:
                df['datetime'] = pd.to_datetime(df['timestamp'], unit='s')
                features['hour'] = df['datetime'].dt.hour
                features['day_of_week'] = df['datetime'].dt.dayofweek
            
            return features.fillna(0)
            
        except Exception as e:
            print(f"Error extracting features: {str(e)}")
            return pd.DataFrame()
    
    def _parse_horizon(self, horizon):
        """시간 범위 파싱 (1h, 24h, 7d 등)"""
        if horizon.endswith('h'):
            return int(horizon[:-1])
        elif horizon.endswith('d'):
            return int(horizon[:-1]) * 24
        else:
            return 24  # 기본값 24시간
