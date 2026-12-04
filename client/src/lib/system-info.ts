// 브라우저 및 시스템 정보를 동적으로 가져오는 유틸리티

export interface SystemInfo {
  browser: string;
  browserVersion: string;
  os: string;
  platform: string;
  screenResolution: string;
  userAgent: string;
}

export function getBrowserInfo(): { name: string; version: string } {
  const userAgent = navigator.userAgent;
  
  // Chrome
  if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) {
    const version = userAgent.match(/Chrome\/(\d+\.?\d*)/)?.[1] || '';
    return { name: 'Chrome', version };
  }
  
  // Edge
  if (userAgent.includes('Edg')) {
    const version = userAgent.match(/Edg\/(\d+\.?\d*)/)?.[1] || '';
    return { name: 'Edge', version };
  }
  
  // Firefox
  if (userAgent.includes('Firefox')) {
    const version = userAgent.match(/Firefox\/(\d+\.?\d*)/)?.[1] || '';
    return { name: 'Firefox', version };
  }
  
  // Safari
  if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
    const version = userAgent.match(/Version\/(\d+\.?\d*)/)?.[1] || '';
    return { name: 'Safari', version };
  }
  
  // Opera
  if (userAgent.includes('OPR')) {
    const version = userAgent.match(/OPR\/(\d+\.?\d*)/)?.[1] || '';
    return { name: 'Opera', version };
  }
  
  return { name: 'Unknown', version: '' };
}

export function getOSInfo(): string {
  const platform = navigator.platform;
  const userAgent = navigator.userAgent;
  
  // Windows
  if (platform.includes('Win')) {
    if (userAgent.includes('Windows NT 10.0')) return 'Windows 10/11';
    if (userAgent.includes('Windows NT 6.3')) return 'Windows 8.1';
    if (userAgent.includes('Windows NT 6.2')) return 'Windows 8';
    if (userAgent.includes('Windows NT 6.1')) return 'Windows 7';
    return 'Windows';
  }
  
  // macOS
  if (platform.includes('Mac')) {
    if (userAgent.includes('Intel Mac OS X')) {
      const version = userAgent.match(/Mac OS X (\d+_\d+_?\d*)/)?.[1];
      if (version) {
        const [major, minor] = version.split('_');
        return `macOS ${major}.${minor}`;
      }
    }
    return 'macOS';
  }
  
  // Linux
  if (platform.includes('Linux')) {
    if (userAgent.includes('Android')) {
      const version = userAgent.match(/Android (\d+\.?\d*)/)?.[1];
      return version ? `Android ${version}` : 'Android';
    }
    return 'Linux';
  }
  
  // iOS
  if (platform.includes('iPhone') || platform.includes('iPad')) {
    const version = userAgent.match(/OS (\d+_\d+_?\d*)/)?.[1];
    if (version) {
      const formattedVersion = version.replace(/_/g, '.');
      return `iOS ${formattedVersion}`;
    }
    return 'iOS';
  }
  
  return platform || 'Unknown';
}

export function getScreenInfo(): { resolution: string } {
  const resolution = `${screen.width} × ${screen.height}`;
  
  return { resolution };
}

export function getSystemInfo(): SystemInfo {
  const browser = getBrowserInfo();
  const os = getOSInfo();
  const screen = getScreenInfo();
  
  const systemInfo: SystemInfo = {
    browser: browser.name,
    browserVersion: browser.version,
    os,
    platform: navigator.platform,
    screenResolution: screen.resolution,
    userAgent: navigator.userAgent,
  };
  
  return systemInfo;
}

export function formatBrowserString(info: SystemInfo): string {
  return info.browserVersion 
    ? `${info.browser} ${info.browserVersion}`
    : info.browser;
}

export function formatSystemSummary(info: SystemInfo): string {
  return `${info.browser} ${info.browserVersion} / ${info.os} / ${info.screenResolution}`;
}