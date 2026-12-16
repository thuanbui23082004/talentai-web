import { Suspense } from 'react';
import { CareerGuide } from '@/features/blog';

export default function ArticlePage() {
  return <Suspense fallback={<main className="ui-container py-10">Đang tải bài viết…</main>}>
    <CareerGuide detail />
  </Suspense>;
}
