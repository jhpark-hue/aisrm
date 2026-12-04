import express, { type Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import { registerRoutes } from "./routes";
import { setupVite, log } from "./vite";
import { serveStatic } from "./static";
import { checkLicense, addLicenseHeaders } from "./middleware/licenseMiddleware";

const app = express();

// CORS 설정 (프로덕션 배포용)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isSameOrigin = (() => {
    if (!origin || !req.headers.host) return false;
    try {
      return new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  })();
  
  // Replit 도메인 패턴 (동적 허용)
  const isReplitOrigin = (() => {
    if (!origin) return false;
    try {
      const hostname = new URL(origin).hostname;
      return hostname.endsWith('.replit.app')
        || hostname.endsWith('.repl.co')
        || hostname.endsWith('.replit.dev');
    } catch {
      return false;
    }
  })();
  
  const allowedOrigins = [
    // 개발 환경에서만 localhost 허용
    ...(process.env.NODE_ENV === 'development' ? [
      'http://localhost:3000',
      'http://localhost:5173', 
      `http://localhost:${process.env.PORT || '5000'}`
    ] : []),
    // 서버 환경 URL들
    process.env.CLIENT_URL,
    process.env.REPLIT_URL,
    process.env.REPLIT_APP_URL
  ].filter(Boolean);

  // origin 허용 여부 확인
  const isAllowed = !origin || 
    isSameOrigin ||
    allowedOrigins.includes(origin) || 
    isReplitOrigin;

  if (isAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  } else {
    // 허용되지 않은 origin은 차단
    console.warn(`Blocked CORS request from unauthorized origin: ${origin}`);
    return res.status(403).json({ message: 'Origin not allowed by CORS policy' });
  }
  
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  
  next();
});

// Static files for uploads directory - 배포 환경에서 uploads 파일 서빙을 위해 추가
const uploadsPath = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use('/uploads', express.static(uploadsPath));

// Body parser 설정 - 음성 데이터 처리를 위해 크기 제한 증가
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

// Performance monitoring middleware
app.use(async (req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    
    // Track request time for performance metrics
    try {
      import('./performanceMonitor.js').then(({ trackRequestTime }) => {
        trackRequestTime(duration);
      }).catch(() => {
        // Ignore if performance monitor not loaded yet
      });
    } catch (error) {
      // Ignore
    }
    
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }
      log(logLine);
    }
  });

  next();
});

// 라이선스 검증 미들웨어 (전역 적용)
// 평가판 15일 만료 시 전체 시스템 접근 차단
app.use(checkLicense);
app.use(addLicenseHeaders);

// Simplified startup to isolate issues
async function startServer() {
  try {
    log('Starting server initialization...');
    
    // 데이터베이스 스키마 자동 동기화
    // docker-entrypoint.sh에서 이미 db:push --force를 실행했으므로
    // 여기서는 추가 컬럼/인덱스만 동기화합니다
    try {
      log('Running schema synchronization...');
      const { syncDatabaseSchema } = await import('./dbSchemaSync');
      await syncDatabaseSchema();
      log('✓ Schema synchronization completed');
    } catch (error) {
      console.error('\n========================================');
      console.error('⚠️  스키마 동기화 중 오류 발생');
      console.error('========================================');
      console.error('오류 상세:', error);
      console.error('\n💡 이 오류는 무시될 수 있습니다.');
      console.error('   docker-entrypoint.sh에서 db:push가 성공했다면');
      console.error('   서버는 정상적으로 동작합니다.\n');
      // 오류를 throw하지 않고 계속 진행 (graceful degradation)
    }
    
    app.get('/health', (req, res) => {
      res.json({ status: 'OK', message: 'Server is running' });
    });

    // Try to register routes with better error handling
    let server;
    try {
      log('Registering routes...');
      server = await registerRoutes(app);
      log('Routes registered successfully');
    } catch (error) {
      console.error('Error registering routes:', error);
      // Create a basic HTTP server if route registration fails
      const { createServer } = await import('http');
      server = createServer(app);
      log('Created basic HTTP server due to route registration failure');
    }

    // Initialize LLM model on startup (for RAG functionality)
    // This is optional - LLM will auto-initialize on first RAG request if it fails here
    if (process.env.OFFLINE_MODE === 'true') {
      try {
        log('Initializing LLM for RAG...');
        const { initializeLLM, getLLMStatus } = await import('./llmService.js');
        await initializeLLM();
        const llmStatus = getLLMStatus();
        if (llmStatus.initialized) {
          log(`✓ LLM initialized successfully: ${llmStatus.modelName}`);
        } else {
          console.error(`✗ Local LLM unavailable: ${llmStatus.error || llmStatus.modelPath}`);
        }
      } catch (error) {
        console.warn('⚠ LLM initialization failed (will retry on first RAG request):', error instanceof Error ? error.message : 'Unknown error');
        // 에러가 발생해도 서버는 계속 시작 (LLM 없이도 기본 기능은 동작)
      }
    }

    // Initialize Tesseract Worker Pool (for efficient OCR processing)
    try {
      log('Initializing Tesseract Worker Pool...');
      const { initializeTesseractPool } = await import('./tesseractPool.js');
      await initializeTesseractPool();
      log('✓ Tesseract Worker Pool initialized successfully');
    } catch (error) {
      console.warn('⚠ Tesseract Worker Pool initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // Worker Pool 실패해도 서버는 계속 시작 (OCR 기능만 비활성화)
    }

    // Initialize OCR Scheduler for batch image processing (10-minute intervals)
    try {
      log('Starting OCR batch scheduler...');
      const { storage } = await import('./storage.js');
      const { initializeOCRScheduler } = await import('./ocrScheduler.js');
      initializeOCRScheduler(storage, 10); // 10분 간격
      log('✓ OCR scheduler started successfully (interval: 10 minutes)');
    } catch (error) {
      console.warn('⚠ OCR scheduler initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // 스케줄러 실패해도 서버는 계속 시작
    }

    // Initialize Embedding Scheduler for batch knowledge base vectorization (30-minute intervals)
    try {
      log('Starting Embedding batch scheduler...');
      const { storage } = await import('./storage.js');
      const { startEmbeddingScheduler } = await import('./embeddingScheduler.js');
      startEmbeddingScheduler(storage);
      log('✓ Embedding scheduler started successfully (interval: 30 minutes)');
    } catch (error) {
      console.warn('⚠ Embedding scheduler initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // 스케줄러 실패해도 서버는 계속 시작
    }

    // Initialize default AI models in database
    try {
      log('Initializing default AI models...');
      const { storage } = await import('./storage.js');
      const { initializeDefaultAiModels } = await import('./modelCatalog.js');
      await initializeDefaultAiModels(storage);
      log('✓ Default AI models initialized successfully');
    } catch (error) {
      console.warn('⚠ AI model initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // AI 모델 등록 실패해도 서버는 계속 시작
    }

    // Initialize SLA policies and holidays
    try {
      log('Initializing SLA policies and holidays...');
      const { seedDefaultSlaPolicies, seedDefaultHolidays } = await import('./sla/seed.js');
      await seedDefaultSlaPolicies();
      await seedDefaultHolidays();
      log('✓ SLA policies and holidays initialized successfully');
    } catch (error) {
      console.warn('⚠ SLA initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // SLA 초기화 실패해도 서버는 계속 시작
    }

    // Initialize license verification scheduler (daily at midnight)
    try {
      log('Starting license verification scheduler...');
      const { startLicenseScheduler } = await import('./licenseScheduler.js');
      await startLicenseScheduler();
      log('✓ License scheduler started successfully (runs daily at 00:00)');
    } catch (error) {
      console.warn('⚠ License scheduler initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // 스케줄러 실패해도 서버는 계속 시작
    }

    // Initialize SLA breach check scheduler (daily)
    try {
      log('Starting SLA breach check scheduler...');
      const { startSlaScheduler } = await import('./slaScheduler.js');
      startSlaScheduler(1440); // 일 1회 (24시간 = 1440분)
      log('✓ SLA scheduler started successfully (interval: 1 day)');
    } catch (error) {
      console.warn('⚠ SLA scheduler initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // 스케줄러 실패해도 서버는 계속 시작
    }

    // Initialize performance monitoring (5-second intervals)
    try {
      log('Starting performance monitoring...');
      const { startMetricsCollection } = await import('./performanceMonitor.js');
      startMetricsCollection();
      log('✓ Performance monitoring started successfully (interval: 5 seconds)');
    } catch (error) {
      console.warn('⚠ Performance monitoring initialization failed:', error instanceof Error ? error.message : 'Unknown error');
      // 모니터링 실패해도 서버는 계속 시작
    }

    // Error handling middleware
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      console.error('Server error:', err);
      res.status(status).json({ message });
    });

    // Setup Vite in development or serve static files in production
    try {
      if (app.get("env") === "development") {
        log('Setting up Vite for development...');
        await setupVite(app, server);
        log('Vite setup completed successfully');
      } else {
        // In production, use static file server (no vite dependency)
        log('Setting up static file serving for production...');
        serveStatic(app);
        log('Static file serving configured successfully');
      }
    } catch (error) {
      console.error('Warning: Failed to setup Vite/static serving:', error);
      // Fallback to basic response
      app.get('*', (req, res) => {
        res.json({ 
          message: 'AISRM 시스템이 실행 중입니다 (Frontend setup failed)',
          timestamp: new Date().toISOString(),
          path: req.path
        });
      });
    }

    // Start the server
    const port = parseInt(process.env.PORT || '5000', 10);
    log(`Attempting to listen on port ${port}...`);
    
    server.listen(port, '0.0.0.0', async () => {
      log(`Server successfully started on port ${port}`);
      
      // 라이선스 상태 출력 (서버 시작 시 한 번만)
      const licenseKey = process.env.LICENSE_KEY;
      if (!licenseKey) {
        const { checkTrialPeriod } = await import('./license.js');
        const trial = await checkTrialPeriod();
        
        // Docker 환경에서 로케일이 없을 수 있으므로 안전한 날짜 포맷 사용
        const formatDate = (date: Date | undefined | null) => {
          if (!date) return 'N/A';
          try {
            return date.toLocaleDateString('ko-KR', {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit'
            });
          } catch {
            // 로케일이 없으면 기본 형식 사용
            try {
              return date.toLocaleDateString();
            } catch {
              // 완전 fallback: ISO 형식
              return date.toISOString().split('T')[0];
            }
          }
        };
        
        if (trial.isValid) {
          console.warn(`⚠️  평가판 모드로 실행 중 (${trial.daysRemaining}일 남음)`);
          console.warn(`   설치일: ${formatDate(trial.installDate)}`);
          console.warn(`   만료일: ${formatDate(trial.expiryDate)}`);
          console.warn('   라이선스 생성: ./scripts/license-generate.sh --months 12 --type standard');
        } else {
          console.error('❌ 평가판 기간이 만료되었습니다!');
          console.error(`   설치일: ${formatDate(trial.installDate)}`);
          console.error(`   만료일: ${formatDate(trial.expiryDate)}`);
          console.error('   라이선스를 구매하여 적용하세요.');
          console.error('   라이선스 생성: ./scripts/license-generate.sh --months 12 --type standard');
        }
      } else {
        const { validateLicenseKey } = await import('./license.js');
        const result = validateLicenseKey(licenseKey);
        
        if (result.valid) {
          console.log('✅ 유효한 라이선스로 실행 중');
          if (result.isUnlimited) {
            console.log('   타입: Unlimited (무제한)');
          } else if (result.daysRemaining !== undefined) {
            console.log(`   만료: ${result.daysRemaining}일 남음`);
            if (result.daysRemaining <= 30) {
              console.warn(`⚠️  라이선스 만료 예정: ${result.daysRemaining}일 남음`);
            }
          }
        } else {
          console.error(`❌ 라이선스 검증 실패: ${result.error}`);
        }
      }
    });

    server.on('error', (error: any) => {
      console.error('Server listen error:', error);
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use`);
      }
    });

    // Handle graceful shutdown
    process.on('SIGTERM', () => {
      log('SIGTERM received, shutting down gracefully');
      server.close(() => {
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('Fatal server startup error:', error);
    process.exit(1);
  }
}

startServer().catch((error) => {
  console.error('Unhandled server startup error:', error);
  process.exit(1);
});
