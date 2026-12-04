// 결함 유형 및 등급 데이터 정의

export interface DefectType {
  id: string;
  name: string;
  description: string;
}

export interface DefectGrade {
  id: string;
  name: string;
  description: string;
}

// 결함 유형 데이터 (CSV에서 추출)
export const defectTypes: DefectType[] = [
  {
    id: "function_missing",
    name: "기능 누락",
    description: "구현되어야 하는 기능이 누락되어 있음"
  },
  {
    id: "function_error",
    name: "기능 오류", 
    description: "구현된 기능이 요청한 요구사항과 다르게 작동하고 있음"
  },
  {
    id: "calculation_defect",
    name: "계산 결함",
    description: "수치에 관련된 연산에 오류"
  },
  {
    id: "screen_defect",
    name: "화면 결함",
    description: "화면의 버튼 이벤트 처리 오류"
  },
  {
    id: "screen_standard_defect",
    name: "화면 표준 결함",
    description: "화면 표준 오류"
  },
  {
    id: "input_validation_error",
    name: "입력 항목 검증 오류",
    description: "입력 필드 Validation 오류"
  },
  {
    id: "output_defect",
    name: "출력 결함",
    description: "보고서, 장표 등 출력물에 표시된 데이터 오류\n보고서, 장표 등 출력물 장표 포맷 오류"
  },
  {
    id: "system_interface_defect",
    name: "타 업무 연계 결함",
    description: "타 시스템 인터페이스의 모듈 오류로 인한 오류\n타 시스템 인터페이스의 모듈 미구현\n전문 미개발, 오류 등으로 인한 오류"
  },
  {
    id: "framework_defect",
    name: "프레임워크 결함",
    description: "프레임 워크 오류"
  },
  {
    id: "improvement",
    name: "개선사항",
    description: "기타 사용자 입장에서 불편한 기능, 개선 요구사항 등"
  },
  {
    id: "additional_request",
    name: "추가 요청 사항",
    description: "기존의 요청 사항이 잘못되어 요청 사항 변경이 필요한 경우"
  },
  {
    id: "other",
    name: "기타",
    description: ""
  }
];

// 결함 등급 데이터 (CSV에서 추출)
export const defectGrades: DefectGrade[] = [
  {
    id: "critical",
    name: "치명적 결함",
    description: "주요 기능이 작동하지 않거나 정확하게 작동하지 않음.\n이 문제가 해결되지 않으면 더 이상 작업 수행 불가능\n요구되는 주요 기능이나 성능 특성이(attributes)누락됨\n업무상 필수적인 예외상황 핸들링이 부적절 하거나 누락됨"
  },
  {
    id: "major",
    name: "주요 결함",
    description: "화면에 구현되어야할 기능이 구현이 되지 않은 경우\n화면에 주요기능이나 업무프로세스가 비정상적으로 수행되는 경우\n사용자로 하여금 보안상에 중대한 피해를 입힐수 있는 경우"
  },
  {
    id: "simple",
    name: "단순 결함",
    description: "화면에서 구현되어야할 기능이 불완전하게 구현되어 있는 경우\n사용자의 기능수행에 영향을 미치는 비기능성 결함"
  },
  {
    id: "minor",
    name: "사소한 결함", 
    description: "일부 미미한 결함을 포함하고 있으나 기능 수행의 대안이 있음\n기능이 전반적으로 제대로 작동되나 일부 불완전\n화면 표준으로부터의 불일치, 사소한 타이밍 오류 등"
  },
  {
    id: "enhancement",
    name: "개선 사항",
    description: "부정적인 영향을 주지 않는 결함\n해당 기능 수행은 가능하나 사용자들의 혼동, 불편을 유발시키는 항목들\n결함이 아니지만 개선사항으로 분류될 수 있는 항목들"
  }
];