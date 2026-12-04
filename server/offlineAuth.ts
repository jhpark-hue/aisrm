import session from "express-session";
import type { Request } from "express";
import type { Express, RequestHandler } from "express";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import type { User as UserType } from "@shared/schema";
import connectPg from "connect-pg-simple";
import bcrypt from "bcrypt";
import { recordLogoutSessionStoreFailure } from "./monitoring";

const scryptAsync = promisify(scrypt);

function requireSetting(name: string): string {
  const value = process.env[name];
  if (!value || value.length < 12) throw new Error(name + " must be set to at least 12 characters");
  return value;
}

// 오프라인 환경에서 사용할 기본 계정들
const DEFAULT_ADMIN = {
  username: "admin",

  firstName: "슈퍼",
  lastName: "관리자",
  email: null,
  role: "admin" as const
};

const DEFAULT_MANAGER = {
  username: "manager",

  firstName: "매니저",
  lastName: "관리자",
  email: null,
  role: "manager" as const
};

declare global {
  namespace Express {
    interface User extends UserType {}
  }
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function getOfflineSession() {
  const sessionTtlSeconds = 7 * 24 * 60 * 60; // 1주일 (초 단위)
  const sessionTtlMs = sessionTtlSeconds * 1000; // 밀리초 단위 (쿠키용)
  
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: true,
    ttl: sessionTtlSeconds, // connect-pg-simple은 초 단위를 기대
    tableName: "sessions",
  });

  return session({
    secret: requireSetting("SESSION_SECRET"),
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false, // 오프라인 환경에서는 HTTPS 없이도 작동
      maxAge: sessionTtlMs, // 쿠키는 밀리초 단위
    },
  });
}

export function regenerateSessionWithUser(
  req: Request,
  user: unknown,
): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenerateError) => {
      if (regenerateError) {
        reject(regenerateError);
        return;
      }

      (req.session as any).user = user;
      req.session.save((saveError) => {
        if (saveError) {
          reject(saveError);
          return;
        }
        resolve();
      });
    });
  });
}

export function regenerateSessionWithDeskUser(
  req: Request,
  deskUser: unknown,
): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenerateError) => {
      if (regenerateError) {
        reject(regenerateError);
        return;
      }

      (req.session as any).deskUser = deskUser;
      req.session.save((saveError) => {
        if (saveError) {
          reject(saveError);
          return;
        }
        resolve();
      });
    });
  });
}

export const LOGOUT_SESSION_FAILURE_MESSAGE =
  "세션 저장소 오류로 로그아웃을 완료하지 못했습니다. 기존 세션이 아직 유효할 수 있으므로 다시 시도해 주세요.";
export const offlineLogoutHandler: RequestHandler = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      recordLogoutSessionStoreFailure("offline", err);
      return res.status(503).json({
        message: LOGOUT_SESSION_FAILURE_MESSAGE,
      });
    }

    res.clearCookie("connect.sid", {
      httpOnly: true,
      secure: false,
      path: "/",
    });
    res.redirect("/auth");
  });
};

export async function setupOfflineAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getOfflineSession());

  // 기본 관리자 계정 생성 (최초 실행시)
  await ensureDefaultAdmin();

  // 로그인 페이지
  app.get("/auth", (req, res) => {
    if (req.session && (req.session as any).user) {
      return res.redirect("/");
    }
    
    res.send(`
      <!DOCTYPE html>
      <html lang="ko">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>AISRM 시스템 로그인</title>
        <style>
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            margin: 0;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .login-container {
            background: white;
            padding: 2rem;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            width: 100%;
            max-width: 400px;
          }
          h1 { 
            text-align: center; 
            color: #333;
            margin-bottom: 2rem;
          }
          .form-group {
            margin-bottom: 1rem;
          }
          label {
            display: block;
            margin-bottom: 0.5rem;
            color: #555;
            font-weight: 500;
          }
          input[type="text"], input[type="password"] {
            width: 100%;
            padding: 0.75rem;
            border: 1px solid #ddd;
            border-radius: 4px;
            font-size: 1rem;
            box-sizing: border-box;
          }
          input[type="text"]:focus, input[type="password"]:focus {
            outline: none;
            border-color: #667eea;
            box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
          }
          button {
            width: 100%;
            padding: 0.75rem;
            background: #667eea;
            color: white;
            border: none;
            border-radius: 4px;
            font-size: 1rem;
            cursor: pointer;
            font-weight: 500;
          }
          button:hover {
            background: #5a6fd8;
          }
          .error {
            color: #e53e3e;
            margin-top: 0.5rem;
            font-size: 0.875rem;
          }
          .default-info {
            background: #f7fafc;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 1rem;
            margin-bottom: 1.5rem;
            font-size: 0.875rem;
            color: #4a5568;
          }
          .default-info strong {
            color: #2d3748;
          }
        </style>
      </head>
      <body>
        <div class="login-container">
          <h1>AISRM 통합정보시스템</h1>
          <div class="default-info">
            <strong>기본 계정 정보:</strong><br>
            사용자명: admin<br>
            비밀번호: 1234
          </div>
          <form action="/api/offline/login" method="POST">
            <div class="form-group">
              <label for="username">사용자명</label>
              <input type="text" id="username" name="username" required>
            </div>
            <div class="form-group">
              <label for="password">비밀번호</label>
              <input type="password" id="password" name="password" required>
            </div>
            <button type="submit">로그인</button>
            ${req.query.error ? `<div class="error">${req.query.error}</div>` : ''}
          </form>
        </div>
      </body>
      </html>
    `);
  });

  // 로그인 처리
  app.post("/api/offline/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.redirect("/auth?error=사용자명과 비밀번호를 입력해주세요.");
      }

      const user = await authenticateUser(username, password);
      if (!user) {
        return res.redirect("/auth?error=잘못된 사용자명 또는 비밀번호입니다.");
      }

      await regenerateSessionWithUser(req, user);
      res.redirect("/");
    } catch (error) {
      console.error("로그인 오류:", error);
      res.redirect("/auth?error=로그인 중 오류가 발생했습니다.");
    }
  });

  // 로그아웃
  app.post("/api/offline/logout", offlineLogoutHandler);

  // 오프라인 모드에서는 routes.ts에서 /api/auth/user를 처리하므로 여기서는 등록하지 않음
}

async function ensureDefaultAdmin() {
  try {
    // Admin 계정 확인 및 생성
    const existingAdmin = await storage.getUserByUsername?.(DEFAULT_ADMIN.username);
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(requireSetting("INITIAL_ADMIN_PASSWORD"), 10);
      await storage.upsertUser?.({
        id: 'admin',
        username: DEFAULT_ADMIN.username,
        password: hashedPassword,
        firstName: DEFAULT_ADMIN.firstName,
        lastName: DEFAULT_ADMIN.lastName,
        email: DEFAULT_ADMIN.email,
        role: DEFAULT_ADMIN.role,
        createdAt: Math.floor(Date.now() / 1000),
        updatedAt: Math.floor(Date.now() / 1000),
      });
      console.log('✓ Default admin account created');
    }
    
    // Manager 계정 확인 및 생성
    const existingManager = await storage.getUserByUsername?.(DEFAULT_MANAGER.username);
    if (!existingManager) {
      const hashedPassword = await bcrypt.hash(requireSetting("INITIAL_MANAGER_PASSWORD"), 10);
      await storage.upsertUser?.({
        id: 'manager',
        username: DEFAULT_MANAGER.username,
        password: hashedPassword,
        firstName: DEFAULT_MANAGER.firstName,
        lastName: DEFAULT_MANAGER.lastName,
        email: DEFAULT_MANAGER.email,
        role: DEFAULT_MANAGER.role,
        createdAt: Math.floor(Date.now() / 1000),
        updatedAt: Math.floor(Date.now() / 1000),
      });
      console.log('✓ Default manager account created');
    }
  } catch (error) {
    console.warn('Warning: Failed to create default accounts:', error);
    // 계정 생성 실패해도 서버는 계속 시작
  }
}

async function authenticateUser(username: string, password: string): Promise<UserType | null> {
  try {
    const user = await storage.getUserByUsername?.(username);
    if (!user || !user.password) {
      return null;
    }

    // bcrypt로 비밀번호 검증
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      return null;
    }

    // 비밀번호 필드 제거한 사용자 정보 반환
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword as UserType;
  } catch (error) {
    console.error("사용자 인증 오류:", error);
    return null;
  }
}

export const isOfflineAuthenticated: RequestHandler = (req, res, next) => {
  const user = (req.session as any)?.user;
  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  
  // req.user에 사용자 정보 설정 (기존 코드 호환성을 위해)
  req.user = user;
  next();
};
