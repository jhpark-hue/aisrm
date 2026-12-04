/**
 * SSO 연계 통합 예시 코드
 * 
 * 이 파일은 외부 SSO 시스템과 연계하기 위한 예시 코드를 포함하고 있습니다.
 * 현재는 모두 주석 처리되어 있으며, 실제 SSO 연계 시 주석을 해제하고 설정을 변경하여 사용하세요.
 * 
 * 지원 SSO 방식:
 * 1. SAML 2.0 (passport-saml)
 * 2. OAuth 2.0 (passport-oauth2)
 * 3. OpenID Connect (passport-openidconnect)
 */

// ============================================================================
// 필요한 패키지 설치 (주석 해제 후 npm install 필요)
// ============================================================================
// npm install passport-saml
// npm install passport-oauth2
// npm install openid-client passport-openidconnect

/*
import type { Express } from 'express';
import passport from 'passport';
import { Strategy as SamlStrategy } from 'passport-saml';
import { Strategy as OAuth2Strategy } from 'passport-oauth2';
import { Strategy as OpenIDConnectStrategy, Issuer } from 'openid-client';

// ============================================================================
// 방식 1: SAML 2.0 기반 SSO 연계
// ============================================================================
// 행정안전부, 공공기관 등에서 주로 사용하는 SAML 기반 SSO 연계 예시

export async function setupSAMLAuth(app: Express) {
  // SAML 설정 (환경 변수에서 가져오기)
  const samlConfig = {
    // IdP(Identity Provider) 설정
    entryPoint: process.env.SAML_ENTRY_POINT || "",
    issuer: process.env.SAML_ISSUER || "",
    callbackUrl: process.env.SAML_CALLBACK_URL || "",
    
    // 인증서 설정
    cert: process.env.SAML_CERT || '', // IdP의 공개 인증서
    privateKey: process.env.SAML_PRIVATE_KEY || '', // SP의 개인키 (선택사항)
    decryptionPvk: process.env.SAML_DECRYPTION_KEY || '', // 복호화 키 (선택사항)
    
    // 추가 옵션
    identifierFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
    wantAssertionsSigned: true,
    signatureAlgorithm: 'sha256',
  };

  passport.use(new SamlStrategy(
    samlConfig,
    async (profile: any, done: any) => {
      try {
        // SAML 응답에서 사용자 정보 추출
        const userId = profile.nameID || profile.id;
        const email = profile.email || profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'];
        const name = profile.displayName || profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'];
        const department = profile.department || profile['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/department'];
        
        // 사용자 정보 매핑
        const user = {
          id: userId,
          email: email,
          firstName: name?.split(' ')[0] || '',
          lastName: name?.split(' ')[1] || '',
          role: 'user', // 기본 역할 (필요 시 SAML attribute에서 가져오기)
          system: department || '', // 부서 정보를 시스템으로 매핑
        };
        
        // 데이터베이스에 사용자 저장/업데이트
        // await storage.upsertUser(user);
        
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }
  ));

  // SAML 로그인 시작 엔드포인트
  app.get('/auth/saml/login', passport.authenticate('saml', {
    failureRedirect: '/login',
    failureFlash: true
  }));

  // SAML 콜백 엔드포인트 (IdP에서 인증 후 리다이렉트)
  app.post('/auth/saml/callback',
    passport.authenticate('saml', { failureRedirect: '/login' }),
    (req, res) => {
      // 인증 성공 시 메인 페이지로 리다이렉트
      res.redirect('/');
    }
  );

  // SAML 로그아웃 엔드포인트
  app.get('/auth/saml/logout', (req, res) => {
    req.logout((err) => {
      if (err) {
        console.error('Logout error:', err);
      }
      // IdP 로그아웃 URL로 리다이렉트
      const logoutUrl = process.env.SAML_LOGOUT_URL || "";
      res.redirect(logoutUrl);
    });
  });

  // SAML 메타데이터 엔드포인트 (IdP 등록 시 필요)
  app.get('/auth/saml/metadata', (req, res) => {
    // SAML 메타데이터 XML 생성 및 반환
    res.type('application/xml');
    // res.send(samlStrategy.generateServiceProviderMetadata(...));
  });
}

// ============================================================================
// 방식 2: OAuth 2.0 기반 SSO 연계
// ============================================================================
// 일반적인 OAuth 2.0 기반 SSO 시스템과 연계

export async function setupOAuth2Auth(app: Express) {
  const oauth2Config = {
    authorizationURL: process.env.OAUTH2_AUTHORIZATION_URL || "",
    tokenURL: process.env.OAUTH2_TOKEN_URL || "",
    clientID: process.env.OAUTH2_CLIENT_ID || '',
    clientSecret: process.env.OAUTH2_CLIENT_SECRET || '',
    callbackURL: process.env.OAUTH2_CALLBACK_URL || "",
  };

  passport.use('oauth2', new OAuth2Strategy(
    oauth2Config,
    async (accessToken: string, refreshToken: string, profile: any, done: any) => {
      try {
        // OAuth2 사용자 정보 엔드포인트 호출
        // const userInfoResponse = await fetch('https://sso.example.com/oauth/userinfo', {
        //   headers: { 'Authorization': `Bearer ${accessToken}` }
        // });
        // const userInfo = await userInfoResponse.json();
        
        // 사용자 정보 매핑
        const user = {
          id: profile.id,
          email: profile.email,
          firstName: profile.given_name || '',
          lastName: profile.family_name || '',
          role: 'user',
          system: profile.department || '',
        };
        
        // 데이터베이스에 사용자 저장/업데이트
        // await storage.upsertUser(user);
        
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }
  ));

  // OAuth2 로그인 시작
  app.get('/auth/oauth2/login', passport.authenticate('oauth2', {
    scope: ['openid', 'profile', 'email']
  }));

  // OAuth2 콜백
  app.get('/auth/oauth2/callback',
    passport.authenticate('oauth2', { failureRedirect: '/login' }),
    (req, res) => {
      res.redirect('/');
    }
  );
}

// ============================================================================
// 방식 3: OpenID Connect (OIDC) 기반 SSO 연계
// ============================================================================
// 최신 표준인 OpenID Connect 기반 SSO 연계 (OAuth 2.0 + ID Token)

export async function setupOIDCAuth(app: Express) {
  try {
    // OIDC Issuer 검색 (자동 설정)
    const issuer = await Issuer.discover(
      process.env.OIDC_ISSUER_URL || ""
    );

    const client = new issuer.Client({
      client_id: process.env.OIDC_CLIENT_ID || '',
      client_secret: process.env.OIDC_CLIENT_SECRET || '',
      redirect_uris: [process.env.OIDC_CALLBACK_URL || ""],
      response_types: ['code'],
    });

    passport.use('oidc', new OpenIDConnectStrategy(
      {
        client,
        params: {
          scope: 'openid profile email',
        },
      },
      async (tokenSet: any, userInfo: any, done: any) => {
        try {
          // ID Token에서 사용자 정보 추출
          const claims = tokenSet.claims();
          
          const user = {
            id: claims.sub, // subject (사용자 고유 ID)
            email: claims.email || userInfo.email,
            firstName: claims.given_name || userInfo.given_name || '',
            lastName: claims.family_name || userInfo.family_name || '',
            role: claims.role || 'user', // 역할 정보
            system: claims.department || userInfo.department || '',
          };
          
          // 데이터베이스에 사용자 저장/업데이트
          // await storage.upsertUser(user);
          
          return done(null, user);
        } catch (error) {
          return done(error);
        }
      }
    ));

    // OIDC 로그인 시작
    app.get('/auth/oidc/login', passport.authenticate('oidc'));

    // OIDC 콜백
    app.get('/auth/oidc/callback',
      passport.authenticate('oidc', { failureRedirect: '/login' }),
      (req, res) => {
        res.redirect('/');
      }
    );

    // OIDC 로그아웃
    app.get('/auth/oidc/logout', (req, res) => {
      const idToken = (req.user as any)?.id_token;
      req.logout((err) => {
        if (err) {
          console.error('Logout error:', err);
        }
        // OIDC End Session 엔드포인트로 리다이렉트
        const logoutUrl = issuer.end_session_endpoint;
        if (logoutUrl && idToken) {
          res.redirect(`${logoutUrl}?id_token_hint=${idToken}&post_logout_redirect_uri=${process.env.BASE_URL}/login`);
        } else {
          res.redirect('/login');
        }
      });
    });
  } catch (error) {
    console.error('OIDC setup failed:', error);
    throw error;
  }
}

// ============================================================================
// SSO 통합 설정 함수
// ============================================================================
// 환경 변수에 따라 적절한 SSO 방식을 선택하여 설정

export async function setupSSOIntegration(app: Express) {
  const ssoType = process.env.SSO_TYPE || 'none'; // 'saml', 'oauth2', 'oidc', 'none'
  
  switch (ssoType) {
    case 'saml':
      console.log('Setting up SAML 2.0 SSO integration...');
      await setupSAMLAuth(app);
      break;
    case 'oauth2':
      console.log('Setting up OAuth 2.0 SSO integration...');
      await setupOAuth2Auth(app);
      break;
    case 'oidc':
      console.log('Setting up OpenID Connect SSO integration...');
      await setupOIDCAuth(app);
      break;
    default:
      console.log('No SSO integration configured (using local auth)');
  }
}

// ============================================================================
// 환경 변수 설정 예시 (.env 파일)
// ============================================================================
// 
// # SSO 타입 선택 (saml, oauth2, oidc, none)
// SSO_TYPE=saml
// 
// # SAML 설정
// 
// # OAuth 2.0 설정
// 
// # OpenID Connect 설정
// 
// # 기본 URL
//
*/

// ============================================================================
// 사용 방법
// ============================================================================
// 
// 1. server/routes.ts 또는 server/index.ts에서 import:
//    import { setupSSOIntegration } from './sso-integration';
// 
// 2. Express 앱 초기화 후 SSO 설정 함수 호출:
//    await setupSSOIntegration(app);
// 
// 3. 필요한 환경 변수 설정 (.env 파일 또는 Replit Secrets)
// 
// 4. 필요한 npm 패키지 설치:
//    npm install passport-saml passport-oauth2 openid-client passport-openidconnect
// 
// 5. 프론트엔드 로그인 페이지에서 SSO 로그인 버튼 추가:
//    <a href="/auth/saml/login">SAML 로그인</a>
//    <a href="/auth/oauth2/login">OAuth 2.0 로그인</a>
//    <a href="/auth/oidc/login">OpenID Connect 로그인</a>
// 
// ============================================================================

export default {};
