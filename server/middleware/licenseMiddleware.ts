import { Request, Response, NextFunction } from 'express';
import { getCachedLicenseStatus } from '../licenseScheduler';
import { formatDate } from '../license';

/**
 * 라이선스 검증 미들웨어 (캐시된 결과 사용)
 * 
 * 매일 자정(00:00)에 라이선스를 검증하여 캐싱합니다.
 * 미들웨어는 매 요청마다 검증하지 않고 캐시된 결과를 사용하여 성능을 최적화합니다.
 * 
 * 라이선스가 없는 경우 15일 평가판 모드로 동작합니다.
 * 평가판 기간이 만료되면 시스템 접근이 제한됩니다.
 */
export function checkLicense(req: Request, res: Response, next: NextFunction) {
  const licenseStatus = getCachedLicenseStatus();

  if (licenseStatus.mode === 'expired') {
    req.app.locals.licenseStatus = licenseStatus;
    
    return res.status(403).json({
      error: '평가판 기간이 만료되었습니다.',
      message: licenseStatus.expiryDate 
        ? `시스템이 ${formatDate(licenseStatus.expiryDate)}에 만료되었습니다. 라이선스를 구매하여 적용하세요.`
        : '평가판 기간이 만료되었습니다. 라이선스를 적용하세요.',
      installDate: licenseStatus.installDate?.toISOString(),
      expiryDate: licenseStatus.expiryDate?.toISOString(),
      contactInfo: '라이선스 문의: license@aisrm.com',
    });
  }

  req.app.locals.licenseStatus = licenseStatus;
  next();
}

/**
 * 라이선스 필수 미들웨어
 * 
 * 유효한 라이선스가 없으면 403 에러를 반환합니다.
 * 특정 기능에만 라이선스를 강제하고 싶을 때 사용합니다.
 */
export function requireLicense(req: Request, res: Response, next: NextFunction) {
  const licenseStatus = req.app.locals.licenseStatus;

  if (!licenseStatus || !licenseStatus.valid) {
    return res.status(403).json({
      error: '유효한 라이선스가 필요합니다.',
      message: licenseStatus?.error || '라이선스를 확인할 수 없습니다.',
    });
  }

  next();
}

/**
 * 라이선스 정보를 응답 헤더에 추가하는 미들웨어
 */
export function addLicenseHeaders(req: Request, res: Response, next: NextFunction) {
  const licenseStatus = req.app.locals.licenseStatus;

  if (licenseStatus) {
    res.setHeader('X-License-Valid', licenseStatus.valid ? 'true' : 'false');
    res.setHeader('X-License-Mode', licenseStatus.mode || 'unknown');
    
    if (licenseStatus.isUnlimited) {
      res.setHeader('X-License-Type', 'unlimited');
    } else if (licenseStatus.daysRemaining !== undefined) {
      res.setHeader('X-License-Days-Remaining', licenseStatus.daysRemaining.toString());
    }
  }

  next();
}
