'use client';
import { useState } from 'react';
import { ArrowUpRight, Check, Flame, LoaderCircle, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { useHotPostAccess } from '@/features/recruiter-services';
import { hotJobMessages as text } from '../../constants/hot-job-messages';
import { HotJobUpgradeDialog } from './hot-job-upgrade-dialog';
import './create-job-hot-option.css';

export function CreateJobHotOption({ access, selected, onChange }: { access: ReturnType<typeof useHotPostAccess>; selected: boolean; onChange: (value: boolean) => void }) {
  const [upgrade, setUpgrade] = useState(false);
  return <section className="hot-post-option" data-selected={selected && access.allowed} aria-labelledby="hot-post-option-title">
    <div className="hot-post-option-heading">
      <span className="hot-post-option-icon"><Flame size={27} aria-hidden="true" /></span>
      <div><span className="hot-post-label"><Flame size={12} aria-hidden="true" />Tin tuyển dụng HOT</span><h2 id="hot-post-option-title">{text.optionTitle}</h2></div>
      <Sparkles className="hot-post-option-spark" size={24} aria-hidden="true" />
    </div>
    <p className="hot-post-option-description">{text.optionDescription}</p>
    <div className="hot-post-option-controls" aria-live="polite">
      {access.isPending ? <p className="hot-post-option-status" role="status"><LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />{text.loading}</p>
        : access.isError ? <div><p className="text-sm" role="alert">{text.subscriptionError}</p><Button type="button" variant="outline" className="mt-3" onClick={() => void access.refetch()}>{text.retry}</Button></div>
        : access.allowed ? <>
          <span className="hot-post-quota"><Check size={15} aria-hidden="true" />{access.remaining === 'UNLIMITED' ? text.unlimited : <><strong>{access.remaining}</strong> {text.available}</>}</span>
          <Checkbox checked={selected} onCheckedChange={onChange} label={text.optionLabel} description={text.optionHint} className="hot-post-checkbox" />
        </> : <>
          <p className="hot-post-option-status">{access.exhausted ? text.exhausted : text.noPlan}</p>
          <Button type="button" className="hot-post-buy-button" onClick={() => setUpgrade(true)}><Flame size={16} aria-hidden="true" />{text.buy}<ArrowUpRight size={16} aria-hidden="true" /></Button>
        </>}
    </div>
    <HotJobUpgradeDialog open={upgrade} onOpenChange={setUpgrade} />
  </section>;
}
