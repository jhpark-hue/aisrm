#!/usr/bin/env tsx
/**
 * AI-SRM 라이선스 생성 CLI 도구
 * 
 * 사용법:
 *   npm run license:generate -- --months 12 --type standard
 *   npm run license:generate -- --months 0 --type unlimited  # 무한 라이선스
 *   npm run license:generate -- --months 6 --type trial --customer "고객명"
 */

import { generateLicenseKey, getLicenseInfo, validateLicenseKey } from '../license.js';
import { readFileSync } from 'fs';
import path from 'path';

// .env 파일 로드 (수동)
try {
  const envPath = path.join(process.cwd(), '.env');
  const envContent = readFileSync(envPath, 'utf-8');
  
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    
    const [key, ...values] = trimmed.split('=');
    if (key && values.length > 0) {
      process.env[key.trim()] = values.join('=').trim();
    }
  });
} catch (error) {
  console.warn('⚠️  .env 파일을 찾을 수 없습니다. 환경 변수가 설정되어 있는지 확인하세요.');
}

interface CliArgs {
  months?: number;
  type?: 'trial' | 'standard' | 'enterprise' | 'unlimited';
  customer?: string;
  customerId?: string;
  validate?: string;
  info?: string;
}

function parseArgs(): CliArgs {
  const args: CliArgs = {};
  const argv = process.argv.slice(2);

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const nextArg = argv[i + 1];

    switch (arg) {
      case '--months':
      case '-m':
        const parsed = parseInt(nextArg, 10);
        if (isNaN(parsed) || parsed < 0) {
          console.error(`❌ 오류: --months 값은 0 이상의 숫자여야 합니다. (입력: ${nextArg})`);
          process.exit(1);
        }
        args.months = parsed;
        i++;
        break;
      case '--type':
      case '-t':
        args.type = nextArg as any;
        i++;
        break;
      case '--customer':
      case '-c':
        args.customer = nextArg;
        i++;
        break;
      case '--customer-id':
        args.customerId = nextArg;
        i++;
        break;
      case '--validate':
      case '-v':
        args.validate = nextArg;
        i++;
        break;
      case '--info':
      case '-i':
        args.info = nextArg;
        i++;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
    }
  }

  return args;
}

function printHelp() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    AI-SRM 라이선스 생성 도구
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

사용법:
  npm run license:generate -- [옵션]

옵션:
  -m, --months <숫자>        라이선스 기간 (월 단위, 0 = 무한)
                             기본값: 12

  -t, --type <타입>          라이선스 타입
                             trial | standard | enterprise | unlimited
                             기본값: standard

  -c, --customer <이름>      고객 이름 (선택사항)
  
  --customer-id <ID>         고객 ID (선택사항)

  -v, --validate <키>        라이선스 키 검증

  -i, --info <키>            라이선스 정보 출력

  -h, --help                 도움말 표시

예시:
  # 12개월 표준 라이선스 생성
  npm run license:generate -- --months 12 --type standard

  # 무한 기간 라이선스 생성
  npm run license:generate -- --months 0 --type unlimited

  # 6개월 체험판 라이선스 (고객 정보 포함)
  npm run license:generate -- --months 6 --type trial --customer "ABC 회사"

  # 라이선스 키 검증
  npm run license:generate -- --validate "AISRM-..."

  # 라이선스 정보 출력
  npm run license:generate -- --info "AISRM-..."

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  `);
}

function main() {
  const args = parseArgs();

  // 검증 모드
  if (args.validate) {
    console.log('\n🔍 라이선스 키 검증 중...\n');
    const result = validateLicenseKey(args.validate);
    
    if (result.valid) {
      console.log('✅ 유효한 라이선스 키입니다.\n');
      console.log(getLicenseInfo(args.validate));
    } else {
      console.log(`❌ 유효하지 않은 라이선스 키: ${result.error}\n`);
      process.exit(1);
    }
    return;
  }

  // 정보 출력 모드
  if (args.info) {
    console.log(getLicenseInfo(args.info));
    return;
  }

  // 생성 모드
  const months = args.months ?? 12;
  const type = args.type ?? 'standard';
  const customer = args.customer;
  const customerId = args.customerId;

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('    AI-SRM 라이선스 생성');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  console.log('설정:');
  console.log(`  - 기간: ${months === 0 ? '무제한' : `${months}개월`}`);
  console.log(`  - 타입: ${type.toUpperCase()}`);
  if (customer) console.log(`  - 고객: ${customer}`);
  if (customerId) console.log(`  - 고객 ID: ${customerId}`);
  console.log();

  try {
    const licenseKey = generateLicenseKey(months, type, {
      name: customer,
      id: customerId,
    });

    console.log('✅ 라이선스 생성 완료!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('라이선스 키:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log(licenseKey);
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // 생성된 라이선스 정보 출력
    console.log(getLicenseInfo(licenseKey));

    console.log('\n💡 .env 파일에 추가하세요:');
    console.log(`LICENSE_KEY=${licenseKey}\n`);

  } catch (error) {
    console.error('❌ 오류:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
