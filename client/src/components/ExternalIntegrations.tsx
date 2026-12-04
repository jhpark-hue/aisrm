import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Webhook, Plus, Trash2, RefreshCw, Link as LinkIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Webhook as WebhookType, ExternalIntegration } from "@shared/schema";

export default function ExternalIntegrations() {
  const { toast } = useToast();

  // Webhook states
  const [webhookDialogOpen, setWebhookDialogOpen] = useState(false);
  const [webhookFormData, setWebhookFormData] = useState({
    name: "",
    url: "",
    method: "POST",
    events: "[]",
    headers: "{}",
    payload: "{}",
    status: "활성",
  });

  // Integration states
  const [integrationDialogOpen, setIntegrationDialogOpen] = useState(false);
  const [integrationFormData, setIntegrationFormData] = useState({
    name: "",
    type: "slack",
    config: "{}",
    status: "활성",
    apiKey: "",
  });

  // Fetch webhooks
  const { data: webhooksData, isLoading: webhooksLoading } = useQuery<{ webhooks: WebhookType[]; total: number }>({
    queryKey: ['/api/webhooks'],
    queryFn: async () => {
      const response = await apiRequest('/api/webhooks?limit=100');
      return response;
    },
  });

  // Fetch integrations
  const { data: integrationsData, isLoading: integrationsLoading } = useQuery<{ integrations: ExternalIntegration[]; total: number }>({
    queryKey: ['/api/integrations'],
    queryFn: async () => {
      const response = await apiRequest('/api/integrations?limit=100');
      return response;
    },
  });

  // Webhook mutations
  const createWebhookMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...webhookFormData,
        events: webhookFormData.events,
        headers: webhookFormData.headers,
        payload: webhookFormData.payload,
      };
      return await apiRequest('/api/webhooks', 'POST', payload);
    },
    onSuccess: () => {
      toast({
        title: "Webhook 생성 완료",
        description: "Webhook이 생성되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/webhooks'] });
      setWebhookDialogOpen(false);
      resetWebhookForm();
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "Webhook 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteWebhookMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/webhooks/${id}`, 'DELETE');
    },
    onSuccess: () => {
      toast({
        title: "삭제 완료",
        description: "Webhook이 삭제되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/webhooks'] });
    },
  });

  // Integration mutations
  const createIntegrationMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...integrationFormData,
        config: integrationFormData.config,
      };
      return await apiRequest('/api/integrations', 'POST', payload);
    },
    onSuccess: () => {
      toast({
        title: "통합 생성 완료",
        description: "외부 통합이 생성되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/integrations'] });
      setIntegrationDialogOpen(false);
      resetIntegrationForm();
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "통합 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteIntegrationMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/integrations/${id}`, 'DELETE');
    },
    onSuccess: () => {
      toast({
        title: "삭제 완료",
        description: "통합이 삭제되었습니다.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/integrations'] });
    },
  });

  const resetWebhookForm = () => {
    setWebhookFormData({
      name: "",
      url: "",
      method: "POST",
      events: "[]",
      headers: "{}",
      payload: "{}",
      status: "활성",
    });
  };

  const resetIntegrationForm = () => {
    setIntegrationFormData({
      name: "",
      type: "slack",
      config: "{}",
      status: "활성",
      apiKey: "",
    });
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      "활성": "bg-green-100 text-green-800",
      "비활성": "bg-gray-100 text-gray-800",
      "오류": "bg-red-100 text-red-800",
    };
    return <Badge className={colors[status] || ""}>{status}</Badge>;
  };

  const getIntegrationTypeBadge = (type: string) => {
    const labels: Record<string, { text: string; color: string }> = {
      "slack": { text: "Slack", color: "bg-purple-100 text-purple-800" },
      "email": { text: "Email", color: "bg-blue-100 text-blue-800" },
      "jira": { text: "Jira", color: "bg-blue-600 text-white" },
      "servicenow": { text: "ServiceNow", color: "bg-green-600 text-white" },
      "custom": { text: "Custom", color: "bg-gray-600 text-white" },
    };
    const info = labels[type] || { text: type, color: "" };
    return <Badge className={info.color}>{info.text}</Badge>;
  };

  return (
    <div className="space-y-4">
      <Tabs defaultValue="webhooks" className="w-full">
        <TabsList>
          <TabsTrigger value="webhooks" data-testid="tab-webhooks">
            <Webhook className="w-4 h-4 mr-2" />
            Webhooks
          </TabsTrigger>
          <TabsTrigger value="integrations" data-testid="tab-integrations">
            <LinkIcon className="w-4 h-4 mr-2" />
            외부 통합
          </TabsTrigger>
        </TabsList>

        <TabsContent value="webhooks" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Webhook className="w-5 h-5" />
                  Webhook 관리
                </CardTitle>
                <Dialog open={webhookDialogOpen} onOpenChange={setWebhookDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={resetWebhookForm} data-testid="button-create-webhook">
                      <Plus className="w-4 h-4 mr-2" />
                      Webhook 추가
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle>새 Webhook 추가</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                      <div>
                        <Label htmlFor="webhook-name">이름</Label>
                        <Input
                          id="webhook-name"
                          value={webhookFormData.name}
                          onChange={(e) => setWebhookFormData({ ...webhookFormData, name: e.target.value })}
                          placeholder="Webhook 이름"
                          data-testid="input-webhook-name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="webhook-url">URL</Label>
                        <Input
                          id="webhook-url"
                          value={webhookFormData.url}
                          onChange={(e) => setWebhookFormData({ ...webhookFormData, url: e.target.value })}
                          placeholder="https://example.com/webhook"
                          data-testid="input-webhook-url"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="webhook-method">HTTP Method</Label>
                          <Select value={webhookFormData.method} onValueChange={(value) => setWebhookFormData({ ...webhookFormData, method: value })}>
                            <SelectTrigger data-testid="select-webhook-method">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="GET">GET</SelectItem>
                              <SelectItem value="POST">POST</SelectItem>
                              <SelectItem value="PUT">PUT</SelectItem>
                              <SelectItem value="DELETE">DELETE</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="webhook-status">상태</Label>
                          <Select value={webhookFormData.status} onValueChange={(value) => setWebhookFormData({ ...webhookFormData, status: value })}>
                            <SelectTrigger data-testid="select-webhook-status">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="활성">활성</SelectItem>
                              <SelectItem value="비활성">비활성</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div>
                        <Label htmlFor="webhook-events">이벤트 (JSON 배열)</Label>
                        <Textarea
                          id="webhook-events"
                          value={webhookFormData.events}
                          onChange={(e) => setWebhookFormData({ ...webhookFormData, events: e.target.value })}
                          placeholder='["error.created", "error.updated"]'
                          rows={2}
                          data-testid="textarea-webhook-events"
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-4">
                        <Button variant="outline" onClick={() => setWebhookDialogOpen(false)} data-testid="button-cancel">
                          취소
                        </Button>
                        <Button onClick={() => createWebhookMutation.mutate()} disabled={createWebhookMutation.isPending} data-testid="button-submit-webhook">
                          {createWebhookMutation.isPending ? "생성 중..." : "생성"}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              {webhooksLoading ? (
                <div className="text-center py-8 text-gray-500">로딩 중...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>이름</TableHead>
                      <TableHead>URL</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>상태</TableHead>
                      <TableHead>마지막 트리거</TableHead>
                      <TableHead>작업</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {webhooksData?.webhooks.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                          등록된 Webhook이 없습니다.
                        </TableCell>
                      </TableRow>
                    ) : (
                      webhooksData?.webhooks.map((webhook) => (
                        <TableRow key={webhook.id} data-testid={`row-webhook-${webhook.id}`}>
                          <TableCell className="font-medium">{webhook.name}</TableCell>
                          <TableCell className="max-w-xs truncate">{webhook.url}</TableCell>
                          <TableCell><Badge variant="outline">{webhook.method}</Badge></TableCell>
                          <TableCell>{getStatusBadge(webhook.status)}</TableCell>
                          <TableCell>
                            {webhook.lastTriggered 
                              ? new Date(webhook.lastTriggered * 1000).toLocaleString()
                              : "-"
                            }
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => deleteWebhookMutation.mutate(webhook.id)}
                              disabled={deleteWebhookMutation.isPending}
                              data-testid={`button-delete-webhook-${webhook.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <LinkIcon className="w-5 h-5" />
                  외부 통합 관리
                </CardTitle>
                <Dialog open={integrationDialogOpen} onOpenChange={setIntegrationDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={resetIntegrationForm} data-testid="button-create-integration">
                      <Plus className="w-4 h-4 mr-2" />
                      통합 추가
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle>새 통합 추가</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                      <div>
                        <Label htmlFor="integration-name">이름</Label>
                        <Input
                          id="integration-name"
                          value={integrationFormData.name}
                          onChange={(e) => setIntegrationFormData({ ...integrationFormData, name: e.target.value })}
                          placeholder="통합 이름"
                          data-testid="input-integration-name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="integration-type">타입</Label>
                        <Select value={integrationFormData.type} onValueChange={(value) => setIntegrationFormData({ ...integrationFormData, type: value })}>
                          <SelectTrigger data-testid="select-integration-type">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="slack">Slack</SelectItem>
                            <SelectItem value="email">Email</SelectItem>
                            <SelectItem value="jira">Jira</SelectItem>
                            <SelectItem value="servicenow">ServiceNow</SelectItem>
                            <SelectItem value="custom">Custom</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="integration-config">설정 (JSON)</Label>
                        <Textarea
                          id="integration-config"
                          value={integrationFormData.config}
                          onChange={(e) => setIntegrationFormData({ ...integrationFormData, config: e.target.value })}
                          placeholder='{"channel": "#incidents", "webhook_url": "..."}'
                          rows={4}
                          data-testid="textarea-integration-config"
                        />
                      </div>
                      <div>
                        <Label htmlFor="integration-apikey">API Key (선택사항)</Label>
                        <Input
                          id="integration-apikey"
                          type="password"
                          value={integrationFormData.apiKey}
                          onChange={(e) => setIntegrationFormData({ ...integrationFormData, apiKey: e.target.value })}
                          placeholder="API Key"
                          data-testid="input-integration-apikey"
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-4">
                        <Button variant="outline" onClick={() => setIntegrationDialogOpen(false)} data-testid="button-cancel">
                          취소
                        </Button>
                        <Button onClick={() => createIntegrationMutation.mutate()} disabled={createIntegrationMutation.isPending} data-testid="button-submit-integration">
                          {createIntegrationMutation.isPending ? "생성 중..." : "생성"}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              {integrationsLoading ? (
                <div className="text-center py-8 text-gray-500">로딩 중...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>이름</TableHead>
                      <TableHead>타입</TableHead>
                      <TableHead>상태</TableHead>
                      <TableHead>마지막 동기화</TableHead>
                      <TableHead>작업</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {integrationsData?.integrations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                          등록된 통합이 없습니다.
                        </TableCell>
                      </TableRow>
                    ) : (
                      integrationsData?.integrations.map((integration) => (
                        <TableRow key={integration.id} data-testid={`row-integration-${integration.id}`}>
                          <TableCell className="font-medium">{integration.name}</TableCell>
                          <TableCell>{getIntegrationTypeBadge(integration.type)}</TableCell>
                          <TableCell>{getStatusBadge(integration.status)}</TableCell>
                          <TableCell>
                            {integration.lastSyncAt 
                              ? new Date(integration.lastSyncAt * 1000).toLocaleString()
                              : "-"
                            }
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled
                                data-testid={`button-sync-integration-${integration.id}`}
                              >
                                <RefreshCw className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => deleteIntegrationMutation.mutate(integration.id)}
                                disabled={deleteIntegrationMutation.isPending}
                                data-testid={`button-delete-integration-${integration.id}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
