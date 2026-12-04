import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Server, Plus, Trash2, Search, Network, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Asset {
  id: number;
  name: string;
  type: string;
  serialNumber: string | null;
  model: string | null;
  location: string | null;
  status: string;
  purchaseDate: number | null;
  warrantyExpiry: number | null;
  assignedTo: string | null;
  notes: string | null;
  relatedErrorIds: string | null;
  createdBy: string;
  createdByUsername: string;
  createdAt: number;
  updatedAt: number;
}

interface AssetDependency {
  id: number;
  assetId: number;
  dependsOnAssetId: number;
  dependencyType: string;
  criticality: string;
  notes: string | null;
  createdAt: number;
  assetName?: string;
  dependsOnAssetName?: string;
}

export default function AssetManagement() {
  const [filterType, setFilterType] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [selectedAssetForDependency, setSelectedAssetForDependency] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    type: "서버",
    serialNumber: "",
    model: "",
    location: "",
    status: "운영중",
    purchaseDate: "",
    warrantyExpiry: "",
    assignedTo: "",
    notes: "",
    relatedErrorIds: "",
  });
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{ assets: Asset[]; total: number }>({
    queryKey: ['/api/assets', filterType, filterStatus, searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterType) params.append('type', filterType);
      if (filterStatus) params.append('status', filterStatus);
      if (searchTerm) params.append('search', searchTerm);
      params.append('limit', '100');
      
      const response = await apiRequest(`/api/assets?${params.toString()}`);
      return response;
    },
  });

  const { data: dependenciesData, isLoading: dependenciesLoading } = useQuery<{ dependencies: AssetDependency[]; total: number }>({
    queryKey: ['/api/asset-dependencies'],
    queryFn: async () => {
      const response = await apiRequest('/api/asset-dependencies?limit=500');
      return response;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...formData,
        purchaseDate: formData.purchaseDate ? Math.floor(new Date(formData.purchaseDate).getTime() / 1000) : null,
        warrantyExpiry: formData.warrantyExpiry ? Math.floor(new Date(formData.warrantyExpiry).getTime() / 1000) : null,
        relatedErrorIds: formData.relatedErrorIds ? formData.relatedErrorIds : null,
      };

      if (editingId) {
        return await apiRequest(`/api/assets/${editingId}`, 'PATCH', payload);
      } else {
        return await apiRequest('/api/assets', 'POST', payload);
      }
    },
    onSuccess: () => {
      toast({
        title: editingId ? "자산 수정 완료" : "자산 등록 완료",
        description: editingId ? "자산 정보가 수정되었습니다." : "새 자산이 등록되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
      setDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: "오류",
        description: "작업에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/assets/${id}`, 'DELETE');
    },
    onSuccess: () => {
      toast({
        title: "삭제 완료",
        description: "자산이 삭제되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/assets'] });
    },
    onError: () => {
      toast({
        title: "오류",
        description: "삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      type: "서버",
      serialNumber: "",
      model: "",
      location: "",
      status: "운영중",
      purchaseDate: "",
      warrantyExpiry: "",
      assignedTo: "",
      notes: "",
      relatedErrorIds: "",
    });
    setEditingId(null);
  };

  const handleEdit = (asset: Asset) => {
    setFormData({
      name: asset.name,
      type: asset.type,
      serialNumber: asset.serialNumber || "",
      model: asset.model || "",
      location: asset.location || "",
      status: asset.status,
      purchaseDate: asset.purchaseDate 
        ? new Date(asset.purchaseDate * 1000).toISOString().slice(0, 10)
        : "",
      warrantyExpiry: asset.warrantyExpiry 
        ? new Date(asset.warrantyExpiry * 1000).toISOString().slice(0, 10)
        : "",
      assignedTo: asset.assignedTo || "",
      notes: asset.notes || "",
      relatedErrorIds: asset.relatedErrorIds || "",
    });
    setEditingId(asset.id);
    setDialogOpen(true);
  };

  const formatDate = (timestamp: number | null) => {
    if (!timestamp) return "-";
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString("ko-KR");
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      "운영중": "bg-green-100 text-green-800",
      "유지보수": "bg-yellow-100 text-yellow-800",
      "고장": "bg-red-100 text-red-800",
      "폐기": "bg-gray-100 text-gray-800",
      "대기중": "bg-blue-100 text-blue-800",
    };
    return <Badge className={colors[status] || ""}>{status}</Badge>;
  };

  const parseErrorIds = (relatedErrorIds: string | null): number[] => {
    if (!relatedErrorIds) return [];
    try {
      return JSON.parse(relatedErrorIds);
    } catch {
      return [];
    }
  };

  const getAssetName = (assetId: number): string => {
    const asset = data?.assets.find(a => a.id === assetId);
    return asset?.name || `자산 #${assetId}`;
  };

  const getAssetDependencies = (assetId: number) => {
    if (!dependenciesData?.dependencies) return { dependsOn: [], dependents: [] };
    
    const dependsOn = dependenciesData.dependencies
      .filter(d => d.assetId === assetId)
      .map(d => ({ ...d, name: getAssetName(d.dependsOnAssetId) }));
    
    const dependents = dependenciesData.dependencies
      .filter(d => d.dependsOnAssetId === assetId)
      .map(d => ({ ...d, name: getAssetName(d.assetId) }));
    
    return { dependsOn, dependents };
  };

  const getCriticalityBadge = (criticality: string) => {
    const colors: Record<string, string> = {
      "높음": "bg-red-100 text-red-800",
      "보통": "bg-yellow-100 text-yellow-800",
      "낮음": "bg-green-100 text-green-800",
    };
    return <Badge className={colors[criticality] || ""}>{criticality}</Badge>;
  };

  const calculateImpactScore = (assetId: number): { score: number; dependents: number; depth: number } => {
    if (!dependenciesData?.dependencies) return { score: 0, dependents: 0, depth: 0 };
    
    const visited = new Set<number>();
    const countDependents = (id: number, currentDepth: number): { count: number; maxDepth: number } => {
      if (visited.has(id)) return { count: 0, maxDepth: currentDepth };
      visited.add(id);
      
      const directDependents = dependenciesData.dependencies.filter(d => d.dependsOnAssetId === id);
      let totalCount = directDependents.length;
      let maxDepth = currentDepth;
      
      directDependents.forEach(d => {
        const result = countDependents(d.assetId, currentDepth + 1);
        totalCount += result.count;
        maxDepth = Math.max(maxDepth, result.maxDepth);
      });
      
      return { count: totalCount, maxDepth };
    };
    
    const result = countDependents(assetId, 0);
    const criticalDeps = dependenciesData.dependencies.filter(
      d => d.dependsOnAssetId === assetId && d.criticality === "높음"
    ).length;
    
    const score = result.count * 10 + criticalDeps * 20 + result.maxDepth * 5;
    
    return { score, dependents: result.count, depth: result.maxDepth };
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="assets" className="w-full">
        <TabsList>
          <TabsTrigger value="assets" data-testid="tab-assets">
            <Server className="w-4 h-4 mr-2" />
            자산 목록
          </TabsTrigger>
          <TabsTrigger value="dependencies" data-testid="tab-dependencies">
            <Network className="w-4 h-4 mr-2" />
            관계도 & 영향도 분석
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assets" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Server className="h-5 w-5" />
                  자산 관리
                </CardTitle>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={resetForm} data-testid="button-create-asset">
                  <Plus className="mr-2 h-4 w-4" />
                  자산 등록
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingId ? "자산 수정" : "자산 등록"}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="name">자산명 *</Label>
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="자산 이름"
                        data-testid="input-asset-name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="type">자산 유형</Label>
                      <Select
                        value={formData.type}
                        onValueChange={(value) => setFormData({ ...formData, type: value })}
                      >
                        <SelectTrigger data-testid="select-asset-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="서버">서버</SelectItem>
                          <SelectItem value="네트워크">네트워크</SelectItem>
                          <SelectItem value="스토리지">스토리지</SelectItem>
                          <SelectItem value="PC">PC</SelectItem>
                          <SelectItem value="모니터">모니터</SelectItem>
                          <SelectItem value="프린터">프린터</SelectItem>
                          <SelectItem value="기타">기타</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="serialNumber">시리얼 번호</Label>
                      <Input
                        id="serialNumber"
                        value={formData.serialNumber}
                        onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
                        placeholder="S/N"
                        data-testid="input-serial-number"
                      />
                    </div>
                    <div>
                      <Label htmlFor="model">모델명</Label>
                      <Input
                        id="model"
                        value={formData.model}
                        onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                        placeholder="모델명"
                        data-testid="input-model"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="location">위치</Label>
                      <Input
                        id="location"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        placeholder="설치 위치"
                        data-testid="input-location"
                      />
                    </div>
                    <div>
                      <Label htmlFor="status">상태</Label>
                      <Select
                        value={formData.status}
                        onValueChange={(value) => setFormData({ ...formData, status: value })}
                      >
                        <SelectTrigger data-testid="select-asset-status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="운영중">운영중</SelectItem>
                          <SelectItem value="유지보수">유지보수</SelectItem>
                          <SelectItem value="고장">고장</SelectItem>
                          <SelectItem value="폐기">폐기</SelectItem>
                          <SelectItem value="대기중">대기중</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="purchaseDate">구매일</Label>
                      <Input
                        id="purchaseDate"
                        type="date"
                        value={formData.purchaseDate}
                        onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                        data-testid="input-purchase-date"
                      />
                    </div>
                    <div>
                      <Label htmlFor="warrantyExpiry">보증 만료일</Label>
                      <Input
                        id="warrantyExpiry"
                        type="date"
                        value={formData.warrantyExpiry}
                        onChange={(e) => setFormData({ ...formData, warrantyExpiry: e.target.value })}
                        data-testid="input-warranty-expiry"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="assignedTo">담당자</Label>
                    <Input
                      id="assignedTo"
                      value={formData.assignedTo}
                      onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                      placeholder="담당자 이름"
                      data-testid="input-assigned-to"
                    />
                  </div>
                  <div>
                    <Label htmlFor="relatedErrorIds">관련 오류 ID (JSON 배열)</Label>
                    <Input
                      id="relatedErrorIds"
                      value={formData.relatedErrorIds}
                      onChange={(e) => setFormData({ ...formData, relatedErrorIds: e.target.value })}
                      placeholder='예: [1, 2, 3]'
                      data-testid="input-related-error-ids"
                    />
                  </div>
                  <div>
                    <Label htmlFor="notes">비고</Label>
                    <Textarea
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="추가 정보"
                      rows={3}
                      data-testid="input-notes"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDialogOpen(false);
                        resetForm();
                      }}
                      data-testid="button-cancel-asset"
                    >
                      취소
                    </Button>
                    <Button
                      onClick={() => createMutation.mutate()}
                      disabled={!formData.name || createMutation.isPending}
                      data-testid="button-save-asset"
                    >
                      {createMutation.isPending ? "처리중..." : editingId ? "수정" : "등록"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="자산명, 시리얼번호, 모델로 검색..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                  data-testid="input-search-assets"
                />
              </div>
            </div>
            <Select value={filterType} onValueChange={(value) => setFilterType(value === "모두" ? "" : value)}>
              <SelectTrigger className="w-[200px]" data-testid="filter-asset-type">
                <SelectValue placeholder="자산 유형 필터" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="모두">전체</SelectItem>
                <SelectItem value="서버">서버</SelectItem>
                <SelectItem value="네트워크">네트워크</SelectItem>
                <SelectItem value="스토리지">스토리지</SelectItem>
                <SelectItem value="PC">PC</SelectItem>
                <SelectItem value="모니터">모니터</SelectItem>
                <SelectItem value="프린터">프린터</SelectItem>
                <SelectItem value="기타">기타</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value === "모두" ? "" : value)}>
              <SelectTrigger className="w-[200px]" data-testid="filter-asset-status">
                <SelectValue placeholder="상태 필터" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="모두">전체</SelectItem>
                <SelectItem value="운영중">운영중</SelectItem>
                <SelectItem value="유지보수">유지보수</SelectItem>
                <SelectItem value="고장">고장</SelectItem>
                <SelectItem value="폐기">폐기</SelectItem>
                <SelectItem value="대기중">대기중</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="text-center py-8">로딩 중...</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>자산명</TableHead>
                  <TableHead>유형</TableHead>
                  <TableHead>시리얼 번호</TableHead>
                  <TableHead>모델</TableHead>
                  <TableHead>위치</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>담당자</TableHead>
                  <TableHead>관련 오류</TableHead>
                  <TableHead>작업</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.assets.map((asset) => (
                  <TableRow key={asset.id} data-testid={`row-asset-${asset.id}`}>
                    <TableCell>{asset.id}</TableCell>
                    <TableCell className="font-medium">{asset.name}</TableCell>
                    <TableCell>{asset.type}</TableCell>
                    <TableCell>{asset.serialNumber || "-"}</TableCell>
                    <TableCell>{asset.model || "-"}</TableCell>
                    <TableCell>{asset.location || "-"}</TableCell>
                    <TableCell>{getStatusBadge(asset.status)}</TableCell>
                    <TableCell>{asset.assignedTo || "-"}</TableCell>
                    <TableCell>
                      {parseErrorIds(asset.relatedErrorIds).length > 0 
                        ? parseErrorIds(asset.relatedErrorIds).join(", ")
                        : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(asset)}
                          data-testid={`button-edit-${asset.id}`}
                        >
                          수정
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => deleteMutation.mutate(asset.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-${asset.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!data?.assets.length && (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">
                      등록된 자산이 없습니다.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </TabsContent>

    <TabsContent value="dependencies" className="mt-4">
      <div className="space-y-4">
        {/* 영향도 분석 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              자산 영향도 분석
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dependenciesLoading ? (
              <div className="text-center py-8 text-gray-500">로딩 중...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>자산</TableHead>
                    <TableHead>유형</TableHead>
                    <TableHead>영향도 점수</TableHead>
                    <TableHead>영향 받는 자산 수</TableHead>
                    <TableHead>영향 깊이</TableHead>
                    <TableHead>작업</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.assets
                    .map(asset => ({
                      ...asset,
                      impact: calculateImpactScore(asset.id)
                    }))
                    .sort((a, b) => b.impact.score - a.impact.score)
                    .map((asset) => (
                      <TableRow key={asset.id} data-testid={`row-impact-${asset.id}`}>
                        <TableCell className="font-medium">{asset.name}</TableCell>
                        <TableCell>{asset.type}</TableCell>
                        <TableCell>
                          <Badge className={
                            asset.impact.score > 100 ? "bg-red-100 text-red-800" :
                            asset.impact.score > 50 ? "bg-yellow-100 text-yellow-800" :
                            "bg-green-100 text-green-800"
                          }>
                            {asset.impact.score}
                          </Badge>
                        </TableCell>
                        <TableCell>{asset.impact.dependents}</TableCell>
                        <TableCell>{asset.impact.depth}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedAssetForDependency(asset.id)}
                            data-testid={`button-view-deps-${asset.id}`}
                          >
                            관계 보기
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  }
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* 선택된 자산의 의존성 상세 */}
        {selectedAssetForDependency && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Network className="w-5 h-5" />
                {getAssetName(selectedAssetForDependency)} - 의존성 관계
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 이 자산이 의존하는 자산들 */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <span className="text-blue-600">↓</span> 의존하는 자산 (Depends On)
                  </h3>
                  {getAssetDependencies(selectedAssetForDependency).dependsOn.length === 0 ? (
                    <p className="text-gray-500 text-sm">의존하는 자산이 없습니다.</p>
                  ) : (
                    <div className="space-y-2">
                      {getAssetDependencies(selectedAssetForDependency).dependsOn.map((dep) => (
                        <div key={dep.id} className="border rounded-lg p-3 bg-blue-50">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{dep.name}</span>
                            {getCriticalityBadge(dep.criticality)}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            <div>유형: {dep.dependencyType}</div>
                            {dep.notes && <div className="text-xs mt-1 italic">{dep.notes}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 이 자산에 의존하는 자산들 */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <span className="text-red-600">↑</span> 영향받는 자산 (Dependents)
                  </h3>
                  {getAssetDependencies(selectedAssetForDependency).dependents.length === 0 ? (
                    <p className="text-gray-500 text-sm">영향받는 자산이 없습니다.</p>
                  ) : (
                    <div className="space-y-2">
                      {getAssetDependencies(selectedAssetForDependency).dependents.map((dep) => (
                        <div key={dep.id} className="border rounded-lg p-3 bg-red-50">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{dep.name}</span>
                            {getCriticalityBadge(dep.criticality)}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            <div>유형: {dep.dependencyType}</div>
                            {dep.notes && <div className="text-xs mt-1 italic">{dep.notes}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-4">
                <Button
                  variant="outline"
                  onClick={() => setSelectedAssetForDependency(null)}
                  data-testid="button-close-dependency"
                >
                  닫기
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 전체 의존성 목록 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Network className="w-5 h-5" />
              전체 의존성 목록
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dependenciesLoading ? (
              <div className="text-center py-8 text-gray-500">로딩 중...</div>
            ) : dependenciesData?.dependencies.length === 0 ? (
              <div className="text-center py-8 text-gray-500">등록된 의존성이 없습니다.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>자산</TableHead>
                    <TableHead>의존 대상</TableHead>
                    <TableHead>의존성 유형</TableHead>
                    <TableHead>중요도</TableHead>
                    <TableHead>비고</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dependenciesData?.dependencies.map((dep) => (
                    <TableRow key={dep.id} data-testid={`row-dependency-${dep.id}`}>
                      <TableCell className="font-medium">{getAssetName(dep.assetId)}</TableCell>
                      <TableCell>{getAssetName(dep.dependsOnAssetId)}</TableCell>
                      <TableCell><Badge variant="outline">{dep.dependencyType}</Badge></TableCell>
                      <TableCell>{getCriticalityBadge(dep.criticality)}</TableCell>
                      <TableCell className="max-w-xs truncate">{dep.notes || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </TabsContent>
  </Tabs>
    </div>
  );
}
