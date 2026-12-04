import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageSquare, Trash2, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Comment {
  id: number;
  errorId: number;
  userId: string;
  username: string;
  userRole: string;
  department: string | null;
  content: string;
  createdAt: number;
}

interface CommentsProps {
  errorId: number;
  currentUser: any;
}

export default function Comments({ errorId, currentUser }: CommentsProps) {
  const [newComment, setNewComment] = useState("");
  const [commentAuthor, setCommentAuthor] = useState("");
  const { toast } = useToast();

  // 댓글 목록 조회
  const { data: comments, isLoading } = useQuery<Comment[]>({
    queryKey: ['/api/comments', errorId],
    queryFn: async () => {
      const response = await apiRequest(`/api/comments/${errorId}`);
      return response.comments || [];
    },
  });

  // 댓글 생성 mutation
  const createCommentMutation = useMutation({
    mutationFn: async (data: { content: string; username: string }) => {
      return await apiRequest("/api/comments", "POST", { 
        errorId, 
        content: data.content,
        username: data.username
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/comments', errorId] });
      setNewComment("");
      setCommentAuthor("");
      toast({
        title: "댓글이 작성되었습니다.",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "댓글 작성 실패",
        description: "댓글 작성 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 댓글 삭제 mutation
  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: number) => {
      return await apiRequest(`/api/comments/${commentId}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/comments', errorId] });
      toast({
        title: "댓글이 삭제되었습니다.",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "댓글 삭제 실패",
        description: "댓글 삭제 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!commentAuthor.trim()) {
      toast({
        title: "작성자 이름을 입력해주세요",
        variant: "destructive",
      });
      return;
    }
    if (!newComment.trim()) {
      toast({
        title: "내용을 입력해주세요",
        variant: "destructive",
      });
      return;
    }
    createCommentMutation.mutate({ content: newComment, username: commentAuthor });
  };

  const handleDelete = (commentId: number) => {
    if (confirm("댓글을 삭제하시겠습니까?")) {
      deleteCommentMutation.mutate(commentId);
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "admin":
        return "bg-blue-100 text-blue-800";
      case "user":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "admin":
        return "관리자";
      case "user":
        return "사용자";
      default:
        return role;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <MessageSquare className="w-5 h-5 mr-2" />
          댓글 ({comments?.length || 0})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 댓글 작성 폼 */}
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">
              작성자 이름
            </label>
            <input
              type="text"
              value={commentAuthor}
              onChange={(e) => setCommentAuthor(e.target.value)}
              placeholder="작성자 이름을 입력하세요 (예: 홍길동)"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              data-testid="input-comment-author"
            />
          </div>
          <Textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="댓글을 입력하세요..."
            className="min-h-[100px]"
            data-testid="textarea-new-comment"
          />
          <div className="flex justify-end">
            <Button
              onClick={handleSubmit}
              disabled={createCommentMutation.isPending}
              data-testid="button-submit-comment"
            >
              {createCommentMutation.isPending ? "작성 중..." : "댓글 작성"}
            </Button>
          </div>
        </div>

        {/* 댓글 목록 */}
        <div className="space-y-3">
          {isLoading ? (
            <div className="text-center py-4 text-gray-500">댓글을 불러오는 중...</div>
          ) : comments && comments.length > 0 ? (
            comments.map((comment) => (
              <div
                key={comment.id}
                className="border rounded-lg p-4 bg-gray-50"
                data-testid={`comment-${comment.id}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <User className="w-4 h-4 text-gray-400" />
                    <span className="font-semibold text-sm">{comment.username}</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${getRoleBadgeColor(
                        comment.userRole
                      )}`}
                    >
                      {getRoleLabel(comment.userRole)}
                    </span>
                    {comment.department && (
                      <span className="text-xs text-gray-500">({comment.department})</span>
                    )}
                  </div>
                  {(currentUser?.id === comment.userId || currentUser?.role === "admin") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(comment.id)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      data-testid={`button-delete-comment-${comment.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
                <p className="text-sm text-gray-700 whitespace-pre-wrap mb-2">{comment.content}</p>
                <p className="text-xs text-gray-400">{formatDate(comment.createdAt)}</p>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-gray-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p>아직 댓글이 없습니다.</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
