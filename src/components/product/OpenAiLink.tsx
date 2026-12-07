'use client';
import Link from 'next/link';
import Icon from '../Icon';
import { OPEN_AI_CHAT } from '../AiChatLauncher';
import { btnSecondary } from '../ui/kit';

export default function OpenAiLink() {
  return <Link href="/ai" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new Event(OPEN_AI_CHAT)); }} className={btnSecondary}><Icon name="spark" />Design with AI chat</Link>;
}
