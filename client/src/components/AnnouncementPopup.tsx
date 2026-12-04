import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Bell, X, ChevronLeft, ChevronRight } from "lucide-react";
import type { Announcement } from "@shared/schema";

const HIDE_TODAY_STORAGE_KEY = "announcement_hide_until";

interface AnnouncementResponse {
  success: boolean;
  data: Announcement[];
}

export default function AnnouncementPopup() {
  const [isOpen, setIsOpen] = useState(false);
  const [hideToday, setHideToday] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hasChecked, setHasChecked] = useState(false);

  const { data: response, isSuccess } = useQuery<AnnouncementResponse>({
    queryKey: ["/api/announcements/active"],
    retry: false,
  });

  const announcements = response?.data || [];

  useEffect(() => {
    if (!isSuccess || hasChecked) {
      return;
    }
    
    if (announcements.length === 0) {
      setHasChecked(true);
      return;
    }

    const hideUntil = localStorage.getItem(HIDE_TODAY_STORAGE_KEY);
    if (hideUntil) {
      const hideUntilDate = new Date(hideUntil);
      const now = new Date();
      if (now < hideUntilDate) {
        setHasChecked(true);
        return;
      }
    }

    setIsOpen(true);
    setHasChecked(true);
  }, [isSuccess, announcements.length, hasChecked]);

  const handleClose = () => {
    if (hideToday) {
      const tomorrow = new Date();
      tomorrow.setHours(23, 59, 59, 999);
      localStorage.setItem(HIDE_TODAY_STORAGE_KEY, tomorrow.toISOString());
    }
    setIsOpen(false);
  };

  const handlePrevious = () => {
    if (announcements && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleNext = () => {
    if (announcements && currentIndex < announcements.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  if (!announcements || announcements.length === 0) {
    return null;
  }

  const currentAnnouncement = announcements[currentIndex];
  
  if (!currentAnnouncement) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-lg max-h-[80vh] flex flex-col p-0" data-testid="dialog-announcement">
        <DialogHeader className="p-6 pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-blue-600" />
              <DialogTitle className="text-lg font-semibold">공지사항</DialogTitle>
              {announcements.length > 1 && (
                <Badge variant="secondary" className="ml-2">
                  {currentIndex + 1} / {announcements.length}
                </Badge>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden px-6">
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-medium text-gray-900" data-testid="text-announcement-title">
                {currentAnnouncement.title}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                {new Date(currentAnnouncement.createdAt * 1000).toLocaleDateString("ko-KR", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
                {" · "}
                {currentAnnouncement.createdByUsername}
              </p>
            </div>

            <ScrollArea className="h-[200px] rounded-md border p-4 bg-gray-50">
              <div
                className="text-sm text-gray-700 whitespace-pre-wrap"
                data-testid="text-announcement-content"
              >
                {currentAnnouncement.content}
              </div>
            </ScrollArea>

            {announcements.length > 1 && (
              <div className="flex justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrevious}
                  disabled={currentIndex === 0}
                  data-testid="button-announcement-prev"
                >
                  <ChevronLeft className="h-4 w-4" />
                  이전
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleNext}
                  disabled={currentIndex === announcements.length - 1}
                  data-testid="button-announcement-next"
                >
                  다음
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between p-6 pt-4 border-t bg-gray-50">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="hideToday"
              checked={hideToday}
              onCheckedChange={(checked) => setHideToday(checked as boolean)}
              data-testid="checkbox-hide-today"
            />
            <label
              htmlFor="hideToday"
              className="text-sm text-gray-600 cursor-pointer select-none"
            >
              오늘 하루 동안 보지 않기
            </label>
          </div>
          <Button
            variant="default"
            onClick={handleClose}
            data-testid="button-announcement-close"
          >
            <X className="h-4 w-4 mr-2" />
            닫기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
