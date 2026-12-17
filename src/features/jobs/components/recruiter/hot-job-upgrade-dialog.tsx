'use client';
import Link from 'next/link';
import { ArrowUpRight, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal, ModalContent } from '@/components/ui/modal';
import { hotJobMessages as text } from '../../constants/hot-job-messages';

export function HotJobUpgradeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <Modal open={open} onOpenChange={onOpenChange}>
    <ModalContent title={text.upgradeTitle} description={text.upgradeDescription} className="max-w-md" footer={<>
      <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Để sau</Button>
      <Link href="/recruiter/pricing" target="_blank" rel="noopener noreferrer" className="hot-post-buy-link">{text.pricing}<ArrowUpRight size={16} aria-hidden="true" /></Link>
    </>}>
      <div className="hot-post-upgrade-note"><Flame size={24} aria-hidden="true" /><p>{text.optionDescription}</p></div>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{text.keepForm}</p>
    </ModalContent>
  </Modal>;
}
