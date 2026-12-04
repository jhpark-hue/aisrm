import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Search, Image as ImageIcon, FileImage } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { Badge } from '@/components/ui/badge';
import { Link } from 'wouter';

interface SearchResult {
  errorId: number;
  similarity: number;
  imageFilename: string;
  error: {
    id: number;
    title: string;
    content: string;
    system: string;
    status: string;
    priority: string;
    createdAt: number;
  };
}

interface SearchResponse {
  query: {
    filename: string;
    ocrText?: string;
  };
  results: SearchResult[];
  totalFound: number;
}

export default function ImageSearch() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const { toast } = useToast();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast({
          variant: 'destructive',
          title: '오류',
          description: '이미지 파일만 업로드할 수 있습니다.',
        });
        return;
      }

      setSelectedFile(file);
      setResults(null);

      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviewUrl(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSearch = async () => {
    if (!selectedFile) {
      toast({
        variant: 'destructive',
        title: '오류',
        description: '검색할 이미지를 선택해주세요.',
      });
      return;
    }

    setSearching(true);

    try {
      const formData = new FormData();
      formData.append('image', selectedFile);
      formData.append('topK', '10');

      const response = await fetch('/api/errors/search-by-image', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.message || '검색에 실패했습니다.';
        const errorDetails = errorData.details || '';
        
        throw new Error(JSON.stringify({
          message: errorMessage,
          details: errorDetails
        }));
      }

      const data: SearchResponse = await response.json();
      setResults(data);

      toast({
        title: '검색 완료',
        description: `${data.totalFound}개의 유사한 이미지를 찾았습니다.`,
      });
    } catch (error) {
      console.error('Image search error:', error);
      
      let errorTitle = '검색 실패';
      let errorDescription = '이미지 검색 중 오류가 발생했습니다.';
      
      if (error instanceof Error) {
        try {
          const errorData = JSON.parse(error.message);
          errorTitle = '이미지 검색 불가';
          errorDescription = errorData.details || errorData.message || errorDescription;
        } catch {
          errorDescription = error.message;
        }
      }
      
      toast({
        variant: 'destructive',
        title: errorTitle,
        description: errorDescription,
      });
    } finally {
      setSearching(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResults(null);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case '완료':
        return 'bg-green-100 text-green-800';
      case '처리중':
        return 'bg-blue-100 text-blue-800';
      case '신청':
      case '접수':
        return 'bg-yellow-100 text-yellow-800';
      case '보류':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case '긴급':
        return 'bg-red-100 text-red-800';
      case '높음':
        return 'bg-orange-100 text-orange-800';
      case '보통':
        return 'bg-blue-100 text-blue-800';
      case '낮음':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('ko-KR');
  };

  return (
    <div className="space-y-6">
      <Card data-testid="image-search-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5" />
            이미지 기반 오류 검색
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <Label htmlFor="image-upload">검색할 이미지 선택</Label>
              <Input
                id="image-upload"
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                data-testid="input-image-upload"
                className="mt-2"
              />
            </div>

            {previewUrl && (
              <div className="space-y-2">
                <Label>미리보기</Label>
                <div className="border rounded-lg p-4">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="max-w-full max-h-64 mx-auto"
                    data-testid="img-preview"
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                onClick={handleSearch}
                disabled={!selectedFile || searching}
                data-testid="button-search"
                className="flex-1"
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    검색 중...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" />
                    유사 이미지 검색
                  </>
                )}
              </Button>
              {(selectedFile || results) && (
                <Button
                  variant="outline"
                  onClick={handleReset}
                  data-testid="button-reset"
                >
                  초기화
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {results && results.query.ocrText && (
        <Card data-testid="ocr-result-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileImage className="w-5 h-5" />
              OCR 텍스트 추출 결과
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-700 whitespace-pre-wrap" data-testid="text-ocr-result">
                {results.query.ocrText}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {results && results.results.length > 0 && (
        <Card data-testid="search-results-card">
          <CardHeader>
            <CardTitle>
              검색 결과 ({results.totalFound}건)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {results.results.map((result, index) => (
                <div
                  key={index}
                  className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                  data-testid={`search-result-${index}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Link 
                          href={`/admin/process/${result.error.id}`}
                          className="text-lg font-semibold hover:text-blue-600 hover:underline"
                        >
                          {result.error.title}
                        </Link>
                        <Badge variant="outline" className="ml-auto">
                          유사도: {(result.similarity * 100).toFixed(1)}%
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">
                        {result.error.content.length > 100
                          ? result.error.content.substring(0, 100) + '...'
                          : result.error.content}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={getStatusColor(result.error.status)}>
                          {result.error.status}
                        </Badge>
                        <Badge className={getPriorityColor(result.error.priority)}>
                          {result.error.priority}
                        </Badge>
                        <span className="text-xs text-gray-500">
                          {result.error.system}
                        </span>
                        <span className="text-xs text-gray-500">
                          {formatDate(result.error.createdAt)}
                        </span>
                        {result.imageFilename && (
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <FileImage className="w-3 h-3" />
                            {result.imageFilename}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {results && results.results.length === 0 && (
        <Card>
          <CardContent className="py-8">
            <div className="text-center text-gray-500">
              <FileImage className="w-12 h-12 mx-auto mb-2 text-gray-400" />
              <p>유사한 이미지를 찾을 수 없습니다.</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
