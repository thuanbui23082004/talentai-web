import { Suspense } from 'react';
import { CareerGuide } from '@/features/blog';

export const metadata = { title: 'Cẩm nang nghề nghiệp | TalentAI' };

export default function GuidePage() {
  return <Suspense fallback={<main className="ui-container py-10">Đang tải cẩm nang…</main>}>
    <CareerGuide />
  </Suspense>;
}
