FROM python:3.11-slim

WORKDIR /app

# 시스템 의존성 설치 (네트워크 타임아웃 및 재시도 설정 추가)
RUN apt-get -o Acquire::http::Timeout=30 -o Acquire::Retries=5 update && \
    apt-get install -y --no-install-recommends \
    gcc \
    g++ \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Python 의존성 설치
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 애플리케이션 복사
COPY . .

# 헬스체크
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD python -c "import requests; requests.get('http://localhost:5001/health')"

# Flask 서버 실행
CMD ["python", "app.py"]
