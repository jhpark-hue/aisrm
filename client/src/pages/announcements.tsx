import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Edit, Trash2, Eye, EyeOff } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { Announcement } from "@shared/schema";

export default function AnnouncementsPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [includeInactive, setIncludeInactive] = useState(false);
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ["/api/announcements", includeInactive],
    queryFn: async () => {
      const response = await fetch(`/api/announcements?includeInactive=${includeInactive}`);
      if (!response.ok) throw new Error("공지사항을 불러오지 못했습니다.");
      const result = await response.json();
      return result.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (announcementData: any) => {
      return apiRequest("/api/announcements", "POST", announcementData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/announcements/active"] });
      toast({
        title: "성공",
        description: "공지사항이 생성되었습니다.",
      });
      handleCloseDialog();
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "공지사항 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest(`/api/announcements/${id}`, "PATCH", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/announcements/active"] });
      toast({
        title: "성공",
        description: "공지사항이 수정되었습니다.",
      });
      handleCloseDialog();
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "공지사항 수정에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/announcements/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/announcements/active"] });
      toast({
        title: "성공",
        description: "공지사항이 삭제되었습니다.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "오류",
        description: error.message || "공지사항 삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingAnnouncement(null);
    setTitle("");
    setContent("");
    setEndDate("");
    setIsActive(true);
  };

  const handleOpenDialog = (announcement?: Announcement) => {
    if (announcement) {
      setEditingAnnouncement(announcement);
      setTitle(announcement.title);
      setContent(announcement.content);
      setEndDate(announcement.endDate ? new Date(announcement.endDate * 1000).toISOString().split('T')[0] : "");
      setIsActive(announcement.isActive === 1);
    } else {
      handleCloseDialog();
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const announcementData = {
      title,
      content,
      endDate: endDate ? Math.floor(new Date(endDate).getTime() / 1000) : null,
      isActive: isActive ? 1 : 0,
    };

    if (editingAnnouncement) {
      updateMutation.mutate({ id: editingAnnouncement.id, data: announcementData });
    } else {
      createMutation.mutate(announcementData);
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("정말로 이 공지사항을 삭제하시겠습니까?")) {
      deleteMutation.mutate(id);
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  return (
    <div className="p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">공지사항 관리</h1>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => handleOpenDialog()} data-testid="button-create-announcement">
                <Plus className="w-4 h-4 mr-2" />
                새 공지사항
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>
                  {editingAnnouncement ? "공지사항 수정" : "새 공지사항"}
                </DialogTitle>
                <DialogDescription>
                  공지사항을 {editingAnnouncement ? "수정" : "작성"}합니다.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="title">제목 *</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    data-testid="input-announcement-title"
                    placeholder="공지사항 제목을 입력하세요"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="content">내용 *</Label>
                  <Textarea
                    id="content"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    required
                    rows={8}
                    data-testid="input-announcement-content"
                    placeholder="공지사항 내용을 입력하세요"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="endDate">게시 종료일자 (선택사항)</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    data-testid="input-announcement-enddate"
                  />
                  <p className="text-xs text-gray-500">
                    비워두면 종료일 없이 계속 표시됩니다.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="isActive"
                    checked={isActive}
                    onCheckedChange={setIsActive}
                    data-testid="switch-announcement-active"
                  />
                  <Label htmlFor="isActive">활성 상태</Label>
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={handleCloseDialog}>
                    취소
                  </Button>
                  <Button type="submit" data-testid="button-save-announcement">
                    {editingAnnouncement ? "수정" : "생성"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <Switch
            id="includeInactive"
            checked={includeInactive}
            onCheckedChange={setIncludeInactive}
            data-testid="switch-include-inactive"
          />
          <Label htmlFor="includeInactive">비활성 공지사항 포함</Label>
        </div>

        {isLoading ? (
          <div className="text-center py-12">로딩 중...</div>
        ) : (
          <div className="space-y-4">
            {data?.announcements?.length === 0 ? (
              <Card className="p-12 text-center text-gray-500">
                공지사항이 없습니다.
              </Card>
            ) : (
              data?.announcements?.map((announcement: Announcement) => (
                <Card
                  key={announcement.id}
                  className="p-6"
                  data-testid={`card-announcement-${announcement.id}`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-xl font-semibold">{announcement.title}</h3>
                        {announcement.isActive === 1 ? (
                          <span className="px-2 py-1 text-xs bg-green-100 text-green-800 rounded">
                            <Eye className="w-3 h-3 inline mr-1" />
                            활성
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs bg-gray-100 text-gray-800 rounded">
                            <EyeOff className="w-3 h-3 inline mr-1" />
                            비활성
                          </span>
                        )}
                      </div>
                      <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap mb-4">
                        {announcement.content}
                      </p>
                      <div className="flex gap-4 text-sm text-gray-500">
                        <span>작성자: {announcement.createdByUsername}</span>
                        <span>게시일: {formatDate(announcement.createdAt)}</span>
                        {announcement.endDate && (
                          <span>종료일: {formatDate(announcement.endDate)}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 ml-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenDialog(announcement)}
                        data-testid={`button-edit-${announcement.id}`}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(announcement.id)}
                        data-testid={`button-delete-${announcement.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
