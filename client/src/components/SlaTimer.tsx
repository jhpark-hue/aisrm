import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Clock, AlertTriangle, CheckCircle2, Pause } from "lucide-react";

interface SlaStatus {
  responseStatus: string;
  resolutionStatus: string;
  responseProgress: number;
  resolutionProgress: number;
  responseRemainingMinutes: number;
  resolutionRemainingMinutes: number;
  isResponseWarning: boolean;
  isResolutionWarning: boolean;
}

interface SlaTimerProps {
  errorId: number | string;
}

export default function SlaTimer({ errorId }: SlaTimerProps) {
  const { data: slaStatus, isLoading } = useQuery<SlaStatus>({
    queryKey: ['/api/errors', errorId, 'sla', 'status'],
    queryFn: async () => {
      const response = await fetch(`/api/errors/${errorId}/sla/status`);
      if (!response.ok) {
        throw new Error('SLA 상태를 가져올 수 없습니다.');
      }
      const result = await response.json();
      return result.status;
    },
    refetchInterval: 60000, // 1분마다 갱신
  });

  if (isLoading) {
    return (
      <Card data-testid="card-sla-timer">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Clock className="w-4 h-4" />
            SLA 타이머
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-2 bg-gray-200 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!slaStatus) {
    return null;
  }

  const formatMinutes = (minutes: number): string => {
    if (minutes < 0) return '초과됨';
    if (minutes < 60) return `${Math.floor(minutes)}분`;
    const hours = Math.floor(minutes / 60);
    const mins = Math.floor(minutes % 60);
    if (hours < 24) return `${hours}시간 ${mins}분`;
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return `${days}일 ${remainingHours}시간`;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'met':
        return <CheckCircle2 className="w-4 h-4 text-green-600" data-testid="icon-sla-met" />;
      case 'breached':
        return <AlertTriangle className="w-4 h-4 text-red-600" data-testid="icon-sla-breached" />;
      case 'paused':
        return <Pause className="w-4 h-4 text-gray-600" data-testid="icon-sla-paused" />;
      default:
        return <Clock className="w-4 h-4 text-blue-600" data-testid="icon-sla-pending" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'met':
        return <Badge variant="default" className="bg-green-500" data-testid="badge-sla-met">준수</Badge>;
      case 'breached':
        return <Badge variant="destructive" data-testid="badge-sla-breached">위반</Badge>;
      case 'paused':
        return <Badge variant="outline" data-testid="badge-sla-paused">일시정지</Badge>;
      default:
        return <Badge variant="secondary" data-testid="badge-sla-pending">진행중</Badge>;
    }
  };

  return (
    <Card data-testid="card-sla-timer">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Clock className="w-4 h-4" />
          SLA 타이머
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 응답 SLA */}
        <div className="space-y-2" data-testid="section-response-sla">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {getStatusIcon(slaStatus.responseStatus)}
              <span className="text-sm font-medium">응답 SLA</span>
            </div>
            {getStatusBadge(slaStatus.responseStatus)}
          </div>
          <Progress 
            value={Math.min(slaStatus.responseProgress, 100)} 
            className="h-2"
            data-testid="progress-response-sla"
          />
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span data-testid="text-response-progress">{Math.floor(slaStatus.responseProgress)}%</span>
            <span data-testid="text-response-remaining">
              {slaStatus.responseStatus === 'met' 
                ? '완료' 
                : slaStatus.responseStatus === 'breached'
                ? '초과됨'
                : `남은 시간: ${formatMinutes(slaStatus.responseRemainingMinutes)}`}
            </span>
          </div>
          {slaStatus.isResponseWarning && slaStatus.responseStatus === 'pending' && (
            <div className="flex items-center gap-1 text-xs text-yellow-600" data-testid="warning-response-sla">
              <AlertTriangle className="w-3 h-3" />
              SLA 임계값 초과 임박
            </div>
          )}
        </div>

        {/* 해결 SLA */}
        <div className="space-y-2" data-testid="section-resolution-sla">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {getStatusIcon(slaStatus.resolutionStatus)}
              <span className="text-sm font-medium">해결 SLA</span>
            </div>
            {getStatusBadge(slaStatus.resolutionStatus)}
          </div>
          <Progress 
            value={Math.min(slaStatus.resolutionProgress, 100)} 
            className="h-2"
            data-testid="progress-resolution-sla"
          />
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span data-testid="text-resolution-progress">{Math.floor(slaStatus.resolutionProgress)}%</span>
            <span data-testid="text-resolution-remaining">
              {slaStatus.resolutionStatus === 'met' 
                ? '완료' 
                : slaStatus.resolutionStatus === 'breached'
                ? '초과됨'
                : `남은 시간: ${formatMinutes(slaStatus.resolutionRemainingMinutes)}`}
            </span>
          </div>
          {slaStatus.isResolutionWarning && slaStatus.resolutionStatus === 'pending' && (
            <div className="flex items-center gap-1 text-xs text-yellow-600" data-testid="warning-resolution-sla">
              <AlertTriangle className="w-3 h-3" />
              SLA 임계값 초과 임박
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
